"""FastAPI application for PrakritiOps."""

from __future__ import annotations

import os
import sqlite3
import threading
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.graph import build_graph
from backend.ml_bridge import (
    get_hyperlocal_signal,
    get_model_showcase,
    nearest_monitoring_ward_id,
    predict_ml_input,
    simulate_ml_scenario,
    warm_up_models,
)
from backend.schemas import (
    AlertStatus,
    AuditEntry,
    ChaosSimulationRequest,
    CitizenReport,
    CitizenReportReceipt,
    ConvertAdvisoryRequest,
    DailyWardStatus,
    DraftAlert,
    HazardSignal,
    HumanDecision,
    ModelDemoRequest,
    NearbyHelpResponse,
    NearbyHelpResponseReceipt,
    NearbyHelpRequest,
    ResolveNearbyHelpReceipt,
    ResolveNearbyHelpRequest,
    Region,
    TriggerCycleRequest,
)
from backend.store import SQLiteStore

_SCENARIOS = {
    "mumbai_flash_flood": {
        "location": "Mumbai - Dadar / Hindmata (Central Mumbai)",
        "region": "mumbai",
        "hazard_type": "FLOOD",
        "severity_tier": "EMERGENCY",
        "risk_score": 94,
        "confidence_score": 0.95,
        "is_false_alarm_risk": False,
        "raw_metrics": {
            "source": "chaos_simulator",
            "rainfall_mm_per_hour": 84.0,
            "relative_humidity_percent": 92,
            "high_tide_meters": 4.6,
        },
    },
    "mumbai_false_alarm": {
        "location": "Mumbai - Andheri Subway (Demo Sensor)",
        "region": "mumbai",
        "hazard_type": "FLOOD",
        "severity_tier": "EMERGENCY",
        "risk_score": 82,
        "confidence_score": 0.34,
        "is_false_alarm_risk": True,
        "raw_metrics": {
            "source": "chaos_simulator",
            "rainfall_mm_per_hour": 195.0,
            "relative_humidity_percent": 21,
            "false_alarm_reason": "Andheri rain gauge spike (195 mm/hr) conflicts with 21% humidity and 0 mm neighbors.",
        },
    },
    "mumbai_heat_humidity": {
        "location": "Mumbai - Bandra Kurla Complex",
        "region": "mumbai",
        "hazard_type": "HEAT",
        "severity_tier": "EMERGENCY",
        "risk_score": 85,
        "confidence_score": 0.91,
        "is_false_alarm_risk": False,
        "raw_metrics": {
            "source": "chaos_simulator",
            "temperature_c": 39.2,
            "relative_humidity_percent": 78,
            "heat_index_c": 48.6,
        },
    },
    "delhi_flash_flood": {
        "location": "Delhi NCR",
        "region": "delhi",
        "hazard_type": "FLOOD",
        "severity_tier": "EMERGENCY",
        "risk_score": 94,
        "confidence_score": 0.94,
        "is_false_alarm_risk": False,
        "raw_metrics": {
            "source": "chaos_simulator",
            "rainfall_mm_per_hour": 72.0,
            "relative_humidity_percent": 84,
        },
    },
    "delhi_false_alarm": {
        "location": "Delhi NCR — demo sensor",
        "region": "delhi",
        "hazard_type": "FLOOD",
        "severity_tier": "EMERGENCY",
        "risk_score": 81,
        "confidence_score": 0.36,
        "is_false_alarm_risk": True,
        "raw_metrics": {
            "source": "chaos_simulator",
            "rainfall_mm_per_hour": 200.0,
            "relative_humidity_percent": 19,
            "false_alarm_reason": "Single rain sensor spike conflicts with low humidity.",
        },
    },
    "delhi_aqi_heatwave": {
        "location": "Delhi NCR - Anand Vihar / ITO",
        "region": "delhi",
        "hazard_type": "AIR_QUALITY",
        "severity_tier": "EMERGENCY",
        "risk_score": 88,
        "confidence_score": 0.92,
        "is_false_alarm_risk": False,
        "raw_metrics": {
            "source": "chaos_simulator",
            "aqi": 388.0,
            "pm2_5": 245.0,
            "temperature_c": 44.2,
            "relative_humidity_percent": 22,
        },
    },
    "maharashtra_water_crisis": {
        "location": "Jalgaon, North Maharashtra",
        "region": "north_maharashtra",
        "hazard_type": "WATER_SHORTAGE",
        "severity_tier": "EMERGENCY",
        "risk_score": 88,
        "confidence_score": 0.87,
        "is_false_alarm_risk": False,
        "raw_metrics": {
            "source": "chaos_simulator",
            "soil_moisture_m3_m3": 0.07,
            "rainfall_deficit_percent": 78,
            "et0_mm_day": 7.1,
        },
    },
}


def _default_daily_status(region: str) -> DailyWardStatus:
    if region == "delhi":
        return DailyWardStatus(
            region=Region.DELHI,
            ward="Delhi NCR - Anand Vihar / Central",
            ward_id="DL-CENTRAL",
            latitude=28.6139,
            longitude=77.2090,
            hazard_type="AIR_QUALITY",
            risk_score=44,
            temp_c=33.5,
            humidity_pct=38.0,
            heat_index_c=33.5,
            rainfall_rate_mm_hr=0.0,
            precipitation_24h_mm=0.0,
            wind_speed_kmh=0.0,
            aqi=242.0,
            pm2_5=112.0,
            soil_moisture=0.20,
            resident_tip_en="PM2.5 is elevated (112 ug/m3) — keep windows shut during morning rush and drink water regularly.",
            resident_tip_hi="हवा में PM2.5 अधिक है (112) — सुबह खिड़कियाँ बंद रखें और नियमित पानी पिएँ।",
            resident_tip_mr="हवेत PM2.5 जास्त आहे (112) — सकाळच्या वेळेत खिडक्या बंद ठेवा आणि भरपूर पाणी प्या.",
            commuter_tip_en="Wear a well-fitting N95 mask for your 9 AM commute and prefer Metro over open two-wheelers.",
            commuter_tip_hi="सुबह 9 बजे की यात्रा में N95 मास्क पहनें और दोपहिया के बजाय मेट्रो चुनें।",
            commuter_tip_mr="सकाळी ९ च्या प्रवासात N95 मास्क वापरा आणि दुचाकीऐवजी मेट्रो निवडा.",
            source="routine_baseline",
        )
    if region == "north_maharashtra":
        return DailyWardStatus(
            region=Region.NORTH_MAHARASHTRA,
            ward="North Maharashtra - Jalgaon / Nashik",
            ward_id="MH-JALGAON",
            latitude=21.0077,
            longitude=75.5626,
            hazard_type="DROUGHT",
            risk_score=38,
            temp_c=36.0,
            humidity_pct=32.0,
            heat_index_c=36.0,
            rainfall_rate_mm_hr=0.0,
            precipitation_24h_mm=0.0,
            wind_speed_kmh=0.0,
            aqi=92.0,
            pm2_5=32.0,
            soil_moisture=0.14,
            resident_tip_en="Soil moisture is low (0.14) — store morning supply in covered containers and avoid non-essential water waste.",
            resident_tip_hi="मिट्टी में नमी कम है (0.14) — सुबह का पानी ढककर रखें और पानी की बर्बादी रोकें।",
            resident_tip_mr="मातीतील ओलावा कमी आहे (0.14) — सकाळचे पाणी झाकलेल्या भांड्यात साठवा आणि पाण्याचा अपव्यय टाळा.",
            commuter_tip_en="Carry 1L drinking water and schedule outdoor farm/highway travel before 11 AM or after 4 PM.",
            commuter_tip_hi="1 लीटर पानी साथ रखें और खेत या हाईवे यात्रा सुबह 11 से पहले या शाम 4 के बाद करें।",
            commuter_tip_mr="सोबत १ लिटर पाणी ठेवा आणि दुपारी ११ ते ४ दरम्यान प्रवास टाळा.",
            source="routine_baseline",
        )
    return DailyWardStatus(
        region=Region.MUMBAI,
        ward="Mumbai - Dadar / Colaba",
        ward_id="MUM-DADAR",
        latitude=19.0760,
        longitude=72.8777,
        hazard_type="HEAT",
        risk_score=41,
        temp_c=31.8,
        humidity_pct=74.0,
        heat_index_c=38.0,
        rainfall_rate_mm_hr=2.0,
        precipitation_24h_mm=18.0,
        wind_speed_kmh=0.0,
        aqi=114.0,
        pm2_5=41.0,
        soil_moisture=0.33,
        resident_tip_en="Coastal humidity is 74% (feels warmer) — drink ORS/water every hour and keep rooms ventilated.",
        resident_tip_hi="मुंबई में नमी 74% है — हर घंटे पानी/ओआरएस पिएँ और घर में हवा आने दें।",
        resident_tip_mr="मुंबईत आर्द्रता ७४% आहे — दर तासाला पाणी/ओआरएस प्या आणि घरात खेळती हवा ठेवा.",
        commuter_tip_en="Carry water on local trains & BEST buses; check high-tide timings before coastal walks.",
        commuter_tip_hi="लोकल ट्रेन व बस में पानी साथ रखें; तटीय सड़कों पर हाई टाइड का समय देखें।",
        commuter_tip_mr="लोकल ट्रेन व बेस्ट प्रवासात पाणी सोबत ठेवा; किनारी भागात भरतीची वेळ तपासा.",
        source="routine_baseline",
    )


def _daily_status_from_signal(signal: HazardSignal) -> DailyWardStatus:
    raw = signal.raw_metrics or {}
    temp_c = float(raw.get("temperature_c", 32.0))
    humidity = float(raw.get("humidity_pct", raw.get("relative_humidity_percent", 55.0)))
    aqi = float(raw.get("aqi", raw.get("us_aqi", 110.0)))
    pm25 = float(raw.get("pm2_5", 38.0))
    soil = raw.get("soil_moisture")
    soil_val = float(soil) if soil is not None else None
    source = str(raw.get("data_source") or "open-meteo")

    if signal.hazard_type == "AIR_QUALITY" or aqi >= 200:
        r_en = f"AQI is {round(aqi)} (PM2.5 {round(pm25)} ug/m3) — keep doors/windows closed during peak traffic."
        r_hi = f"AQI {round(aqi)} (PM2.5 {round(pm25)}) है — ट्रैफिक समय में खिड़कियाँ बंद रखें।"
        r_mr = f"AQI {round(aqi)} (PM2.5 {round(pm25)}) आहे — गर्दीच्या वेळी खिडक्या बंद ठेवा."
        c_en = f"PM2.5 is {round(pm25)} ug/m3 — wear an N95 mask for your commute and choose Metro/closed transit."
        c_hi = f"PM2.5 {round(pm25)} है — यात्रा में N95 मास्क पहनें और मेट्रो चुनें।"
        c_mr = f"PM2.5 {round(pm25)} आहे — प्रवासात N95 मास्क वापरा आणि मेट्रो निवडा."
    elif signal.hazard_type == "FLOOD":
        r_en = f"Active rain risk ({signal.risk_score}/100) — keep drains clear and emergency kit charged."
        r_hi = f"बारिश जोखिम ({signal.risk_score}/100) — नालियाँ साफ रखें और टॉर्च/फोन चार्ज रखें।"
        r_mr = f"पावसाचा धोका ({signal.risk_score}/100) — गटारे मोकळी ठेवा आणि फोन चार्ज ठेवा."
        c_en = "Watch for localized waterlogging at subways and allow extra 20 mins for transit."
        c_hi = "सबवे व निचले रास्तों पर जलभराव देखें और यात्रा के लिए अतिरिक्त समय रखें।"
        c_mr = "सबवे व सखल रस्त्यांवर पाणी साचण्याची शक्यता आहे; प्रवासासाठी जादा वेळ ठेवा."
    elif signal.hazard_type in ("DROUGHT", "WATER_SHORTAGE"):
        r_en = f"Water-stress index {signal.risk_score}/100 — store drinking supply safely and conserve household water."
        r_hi = f"जल-दबाव स्तर {signal.risk_score}/100 — पीने का पानी सुरक्षित भरें और पानी बचाएँ।"
        r_mr = f"पाण्याचा ताण {signal.risk_score}/100 — पिण्याचे पाणी सुरक्षित साठवा आणि जपून वापरा."
        c_en = "Carry drinking water on transit; avoid midday travel in dry heat."
        c_hi = "सफर में पानी साथ रखें और दोपहर की धूप में यात्रा कम करें।"
        c_mr = "प्रवासात पाणी सोबत ठेवा आणि दुपारच्या उन्हात प्रवास टाळा."
    else:
        r_en = f"Temp {round(temp_c, 1)}°C ({round(humidity)}% RH) — hydrate every 45 mins and keep rooms shaded."
        r_hi = f"तापमान {round(temp_c, 1)}°C (नमी {round(humidity)}%) — हर 45 मिनट में पानी पिएँ।"
        r_mr = f"तापमान {round(temp_c, 1)}°C (आर्द्रता {round(humidity)}%) — दर ४५ मिनिटांनी पाणी प्या."
        c_en = f"Temp {round(temp_c, 1)}°C — carry water on your commute and wait in shaded concourses."
        c_hi = f"तापमान {round(temp_c, 1)}°C — यात्रा में पानी रखें और छाया में प्रतीक्षा करें।"
        c_mr = f"तापमान {round(temp_c, 1)}°C — प्रवासात पाणी सोबत ठेवा आणि सावलीत थांबा."

    return DailyWardStatus(
        region=Region(signal.region),
        ward=signal.location,
        ward_id=raw.get("ward_id"),
        latitude=raw.get("latitude"),
        longitude=raw.get("longitude"),
        hazard_type=signal.hazard_type,
        risk_score=signal.risk_score,
        temp_c=round(temp_c, 1),
        humidity_pct=round(humidity, 1),
        heat_index_c=round(float(raw.get("heat_index_c", temp_c)), 1),
        rainfall_rate_mm_hr=round(float(raw.get("rainfall_rate_mm_hr", 0.0)), 1),
        precipitation_24h_mm=round(float(raw.get("precipitation_24h_mm", 0.0)), 1),
        wind_speed_kmh=round(float(raw.get("wind_speed_kmh", 0.0)), 1),
        aqi=round(aqi, 1),
        pm2_5=round(pm25, 1),
        soil_moisture=round(soil_val, 3) if soil_val is not None else None,
        resident_tip_en=r_en,
        resident_tip_hi=r_hi,
        resident_tip_mr=r_mr,
        commuter_tip_en=c_en,
        commuter_tip_hi=c_hi,
        commuter_tip_mr=c_mr,
        source=source,
    )


def _default_db_path() -> Path:
    return Path(os.getenv("PRAKRITIOPS_DB_PATH", Path(__file__).with_name("prakritiops.db")))


class PrakritiOpsService:
    def __init__(self, db_path: str | Path | None = None) -> None:
        db_path = Path(db_path or _default_db_path())
        self.store = SQLiteStore(db_path)
        checkpoint_path = db_path.with_name(f"{db_path.stem}.checkpoints.sqlite")
        checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
        self._checkpoint_connection = sqlite3.connect(
            checkpoint_path, check_same_thread=False, timeout=10.0
        )
        self._graph = build_graph(self.store, self._checkpoint_connection)
        self._graph_lock = threading.RLock()
        self._daily_status_lock = threading.RLock()
        self._daily_cache: dict[str, DailyWardStatus] = {}

    def trigger(self, signal: HazardSignal) -> DraftAlert:
        thread_id = str(uuid.uuid4())
        config = {"configurable": {"thread_id": thread_id}}
        with self._graph_lock:
            result = self._graph.invoke(
                {"signal": signal.model_dump(mode="json"), "thread_id": thread_id},
                config=config,
            )
        alert = DraftAlert.model_validate(result["draft"])
        self.store.upsert_alert(alert)
        with self._daily_status_lock:
            self._daily_cache[str(signal.region)] = _daily_status_from_signal(signal)
        return alert

    def get_daily_status(
        self,
        region: str,
        refresh: bool = False,
        latitude: float | None = None,
        longitude: float | None = None,
    ) -> DailyWardStatus:
        cache_key = region
        if latitude is not None and longitude is not None:
            ward_id = nearest_monitoring_ward_id(region, latitude, longitude)
            if ward_id:
                cache_key = f"{region}:{ward_id}"
        with self._daily_status_lock:
            cached = self._daily_cache.get(cache_key)
            if cached is not None:
                age = (datetime.now(timezone.utc) - cached.updated_at).total_seconds()
                if not refresh or age < 60:
                    return cached
            if refresh:
                if latitude is None or longitude is None:
                    signal_data = get_hyperlocal_signal(region)
                else:
                    signal_data = get_hyperlocal_signal(region, latitude, longitude)
                signal = HazardSignal.model_validate(signal_data)
                status = _daily_status_from_signal(signal)
                self._daily_cache[cache_key] = status
                return status
            return _default_daily_status(region)

    def convert_report_to_advisory(self, req: ConvertAdvisoryRequest) -> DraftAlert:
        reports = self.store.list_reports()
        target = next((r for r in reports if r.id == req.report_id), None)
        if not target:
            raise KeyError(f"Citizen report not found: {req.report_id}")

        region_guess = Region.MUMBAI
        ward_lower = target.ward.lower()
        if any(k in ward_lower for k in ("delhi", "ito", "minto", "rohini", "anand", "dwarka", "hauz")):
            region_guess = Region.DELHI
        elif any(k in ward_lower for k in ("jalgaon", "nashik", "bhusawal", "dhule", "malegaon")):
            region_guess = Region.NORTH_MAHARASHTRA

        note_text = target.note.strip() or f"{target.report_type.replace('_', ' ').lower()} reported by resident"
        if target.report_type == "WATER_SHORTAGE":
            hazard_type = "WATER_SHORTAGE"
            commuter_steps = [
                f"Carry drinking water before entering {target.ward}; local refill booths may be dry.",
                "Use municipal hydration hubs at nearby transit stations.",
                "Report empty public water points in the Citizen app.",
            ]
            resident_steps = [
                f"Conserve stored drinking water in {target.ward}; emergency tanker dispatch requested.",
                "Follow verified ward tanker timing updates before queuing.",
                "Prioritize safe water for infants, elderly, and patients.",
            ]
            en_summary = f"Verified Ground Advisory ({target.ward}): {note_text}."
            hi_summary = f"नागरिक सूचना पुष्टि ({target.ward}): {note_text}। पानी की बचत करें और टैंकर अपडेट देखें।"
            mr_summary = f"नागरिक माहिती पडताळणी ({target.ward}): {note_text}. पाणी जपून वापरा आणि टँकर सूचना पाहा."
        else:
            hazard_type = "FLOOD" if target.report_type == "ROAD_BLOCKED" else "HEAT"
            commuter_steps = [
                f"AVOID {target.ward} stretch right now: {note_text}.",
                "Use Metro, rail, or elevated arterial bypass routes instead.",
                "Allow extra 25 mins and follow traffic police diversions.",
            ]
            resident_steps = [
                f"Stay clear of blocked/hazardous stretch near {target.ward} ({note_text}).",
                "Keep emergency numbers (112 / 1078) handy if someone needs assistance.",
                "Share verified diversion updates with neighbors.",
            ]
            en_summary = f"Commuter Diversion Advisory ({target.ward}): {note_text}."
            hi_summary = f"यात्री मार्ग परिवर्तन ({target.ward}): {note_text}। कृपया वैकल्पिक मार्ग या मेट्रो का उपयोग करें।"
            mr_summary = f"प्रवासी मार्ग बदल सूचना ({target.ward}): {note_text}. कृपया पर्यायी मार्ग किंवा मेट्रो वापरा."

        thread_id = f"adv-{target.id}"
        alert = DraftAlert(
            thread_id=thread_id,
            status=AlertStatus.APPROVED,
            region=region_guess,
            ward=target.ward,
            hazard_type=hazard_type,
            severity_tier="EMERGENCY",
            risk_score=78,
            resident_steps=resident_steps,
            commuter_steps=commuter_steps,
            coordinator_steps=[
                f"Verify field clearance at {target.ward} ({note_text}).",
                "Coordinate traffic police / municipal response team.",
                "Mark advisory resolved once stretch reopens.",
            ],
            hindi_resident_steps=resident_steps,
            hindi_commuter_steps=commuter_steps,
            marathi_resident_steps=resident_steps,
            marathi_commuter_steps=commuter_steps,
            english_summary=en_summary[:480],
            hindi_summary=hi_summary[:480],
            marathi_summary=mr_summary[:480],
            ml_confidence=0.95,
            is_false_alarm_risk=False,
            agent_trace=[
                f"Citizen ground-truth report ({target.report_type}) received from {target.ward}: '{note_text}'.",
                "Coordinator triggered 1-click Citizen -> Commuter Advisory conversion.",
                f"Approved and published immediately by {req.coordinator_name} to Citizen & Commuter PWA.",
            ],
            raw_metrics={"source": "citizen_ground_report", "report_id": target.id},
        )
        self.store.upsert_alert(alert)
        self.store.append_audit(
            alert,
            action="CONVERTED_TO_ADVISORY",
            coordinator_name=req.coordinator_name,
            reason=f"Converted citizen report {target.id} ({target.report_type}) into Commuter Advisory.",
        )
        return alert

    def decide(self, decision: HumanDecision) -> DraftAlert:
        config = {"configurable": {"thread_id": decision.thread_id}}
        with self._graph_lock:
            snapshot = self._graph.get_state(config)
            if not snapshot.values:
                raise KeyError("No alert found for this thread_id")
            current = DraftAlert.model_validate(snapshot.values["draft"])
            if current.status != AlertStatus.PENDING_APPROVAL:
                raise ValueError(f"Alert is already {current.status}")
            self._graph.update_state(config, {"human_decision": decision.model_dump(mode="json")})
            result = self._graph.invoke(None, config=config)
        alert = DraftAlert.model_validate(result["draft"])
        self.store.upsert_alert(alert)
        return alert

    def convert_report_to_advisory(self, req: ConvertAdvisoryRequest) -> DraftAlert:
        reports = self.store.list_reports()
        target = next((r for r in reports if r.id == req.report_id), None)
        if not target:
            raise KeyError(f"Citizen report not found: {req.report_id}")

        region_guess = Region.MUMBAI
        ward_lower = target.ward.lower()
        if any(k in ward_lower for k in ("delhi", "ito", "minto", "rohini", "anand", "dwarka", "hauz")):
            region_guess = Region.DELHI
        elif any(k in ward_lower for k in ("jalgaon", "nashik", "bhusawal", "dhule", "malegaon")):
            region_guess = Region.NORTH_MAHARASHTRA

        note_text = target.note.strip() or f"{target.report_type.replace('_', ' ').lower()} reported by resident"
        if target.report_type == "WATER_SHORTAGE":
            hazard_type = "WATER_SHORTAGE"
            commuter_steps = [
                f"Carry drinking water before entering {target.ward}; local refill booths may be dry.",
                "Use municipal hydration hubs at nearby transit stations.",
                "Report empty public water points in the Citizen app.",
            ]
            resident_steps = [
                f"Conserve stored drinking water in {target.ward}; emergency tanker dispatch requested.",
                "Follow verified ward tanker timing updates before queuing.",
                "Prioritize safe water for infants, elderly, and patients.",
            ]
            en_summary = f"Verified Ground Advisory ({target.ward}): {note_text}."
            hi_summary = f"नागरिक सूचना पुष्टि ({target.ward}): {note_text}। पानी की बचत करें और टैंकर अपडेट देखें।"
            mr_summary = f"नागरिक माहिती पडताळणी ({target.ward}): {note_text}. पाणी जपून वापरा आणि टँकर सूचना पाहा."
        else:
            hazard_type = "FLOOD" if target.report_type == "ROAD_BLOCKED" else "HEAT"
            commuter_steps = [
                f"AVOID {target.ward} stretch right now: {note_text}.",
                "Use Metro, rail, or elevated arterial bypass routes instead.",
                "Allow extra 25 mins and follow traffic police diversions.",
            ]
            resident_steps = [
                f"Stay clear of blocked/hazardous stretch near {target.ward} ({note_text}).",
                "Keep emergency numbers (112 / 1078) handy if someone needs assistance.",
                "Share verified diversion updates with neighbors.",
            ]
            en_summary = f"Commuter Diversion Advisory ({target.ward}): {note_text}."
            hi_summary = f"यात्री मार्ग परिवर्तन ({target.ward}): {note_text}। कृपया वैकल्पिक मार्ग या मेट्रो का उपयोग करें।"
            mr_summary = f"प्रवासी मार्ग बदल सूचना ({target.ward}): {note_text}. कृपया पर्यायी मार्ग किंवा मेट्रो वापरा."

        thread_id = f"adv-{target.id}"
        alert = DraftAlert(
            thread_id=thread_id,
            status=AlertStatus.APPROVED,
            region=region_guess,
            ward=target.ward,
            hazard_type=hazard_type,
            severity_tier="EMERGENCY",
            risk_score=78,
            resident_steps=resident_steps,
            commuter_steps=commuter_steps,
            coordinator_steps=[
                f"Verify field clearance at {target.ward} ({note_text}).",
                "Coordinate traffic police / municipal response team.",
                "Mark advisory resolved once stretch reopens.",
            ],
            hindi_resident_steps=resident_steps,
            hindi_commuter_steps=commuter_steps,
            marathi_resident_steps=resident_steps,
            marathi_commuter_steps=commuter_steps,
            english_summary=en_summary[:480],
            hindi_summary=hi_summary[:480],
            marathi_summary=mr_summary[:480],
            ml_confidence=0.95,
            is_false_alarm_risk=False,
            agent_trace=[
                f"Citizen ground-truth report ({target.report_type}) received from {target.ward}: '{note_text}'.",
                "Coordinator triggered 1-click Citizen -> Commuter Advisory conversion.",
                f"Approved and published immediately by {req.coordinator_name} to Citizen & Commuter PWA.",
            ],
            raw_metrics={"source": "citizen_ground_report", "report_id": target.id},
        )
        self.store.upsert_alert(alert)
        self.store.append_audit(
            alert,
            action="CONVERTED_TO_ADVISORY",
            coordinator_name=req.coordinator_name,
            reason=f"Converted citizen report {target.id} ({target.report_type}) into Commuter Advisory.",
        )
        return alert

    def close(self) -> None:
        self._checkpoint_connection.close()
        self.store.close()


def create_app(
    service_factory: Callable[[], PrakritiOpsService] | None = None,
) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.prakritiops = (
            service_factory() if service_factory else PrakritiOpsService()
        )
        try:
            if service_factory is None:
                warm_up_models()
            yield
        finally:
            app.state.prakritiops.close()

    app = FastAPI(
        title="PrakritiOps API",
        description=(
            "Offline-aware hyperlocal hazard response with human approval for "
            "all emergency broadcasts."
        ),
        version="0.1.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$",
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    def service() -> PrakritiOpsService:
        return app.state.prakritiops

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "prakritiops"}

    @app.post("/api/trigger-cycle", response_model=DraftAlert)
    def trigger_cycle(request: TriggerCycleRequest | None = None) -> DraftAlert:
        selected_region = (request or TriggerCycleRequest()).region
        try:
            signal = HazardSignal.model_validate(
                get_hyperlocal_signal(str(selected_region))
            )
            return service().trigger(signal)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Risk assessment failed: {exc}") from exc

    @app.post("/api/chaos-simulate", response_model=DraftAlert)
    def chaos_simulate(request: ChaosSimulationRequest) -> DraftAlert:
        signal = HazardSignal.model_validate(_SCENARIOS[request.scenario])
        return service().trigger(signal)

    @app.get("/api/pending-approvals", response_model=list[DraftAlert])
    def pending_approvals() -> list[DraftAlert]:
        return service().store.list_alerts(("PENDING_APPROVAL",))

    @app.post("/api/decide", response_model=DraftAlert)
    def decide(decision: HumanDecision) -> DraftAlert:
        try:
            return service().decide(decision)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

    @app.get("/api/alerts/live", response_model=list[DraftAlert])
    def live_alerts() -> list[DraftAlert]:
        return service().store.list_alerts(("APPROVED", "AUTO_PUBLISHED"))

    @app.get("/api/audit-log", response_model=list[AuditEntry])
    def audit_log() -> list[AuditEntry]:
        return service().store.list_audit()

    @app.post("/api/citizen/report", response_model=CitizenReportReceipt)
    def citizen_report(report: CitizenReport) -> CitizenReportReceipt:
        inserted = service().store.save_report(report)
        return CitizenReportReceipt(report=report, duplicate=not inserted)

    @app.get("/api/daily-status", response_model=DailyWardStatus)
    def daily_status(
        region: Region = Region.MUMBAI,
        refresh: bool = False,
        latitude: float | None = Query(default=None, ge=-90, le=90),
        longitude: float | None = Query(default=None, ge=-180, le=180),
    ) -> DailyWardStatus:
        if (latitude is None) != (longitude is None):
            raise HTTPException(status_code=422, detail="latitude and longitude must be supplied together")
        try:
            return service().get_daily_status(
                str(region),
                refresh=refresh,
                latitude=latitude,
                longitude=longitude,
            )
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Daily status failed: {exc}") from exc

    @app.post("/api/citizen/convert-advisory", response_model=DraftAlert)
    def convert_citizen_advisory(request: ConvertAdvisoryRequest) -> DraftAlert:
        try:
            return service().convert_report_to_advisory(request)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @app.get("/api/citizen/reports", response_model=list[CitizenReport])
    def citizen_reports() -> list[CitizenReport]:
        return service().store.list_reports()

    @app.get("/api/citizen/nearby-help", response_model=list[NearbyHelpRequest])
    def nearby_help(
        region: Region,
        lat: float | None = Query(default=None, ge=-90, le=90),
        lng: float | None = Query(default=None, ge=-180, le=180),
        ward: str | None = Query(default=None, min_length=1, max_length=160),
        radius_m: int = Query(default=3000, ge=250, le=50000),
        scope: str | None = Query(default=None),
    ) -> list[NearbyHelpRequest]:
        is_coordinator = (scope or "").lower() == "coordinator"
        if (lat is None) != (lng is None):
            raise HTTPException(status_code=422, detail="lat and lng must be supplied together")
        if not is_coordinator and lat is None and not ward:
            raise HTTPException(status_code=422, detail="Supply GPS coordinates or a ward")
        return service().store.list_nearby_help(
            region=region,
            lat=lat,
            lng=lng,
            ward=ward,
            radius_m=radius_m,
            include_all=is_coordinator,
        )

    @app.post(
        "/api/citizen/nearby-help/{request_id}/respond",
        response_model=NearbyHelpResponseReceipt,
    )
    def respond_to_nearby_help(
        request_id: str,
        response: NearbyHelpResponse,
    ) -> NearbyHelpResponseReceipt:
        result = service().store.respond_to_nearby_help(
            request_id=request_id,
            responder_id=response.responder_id,
        )
        if result is None:
            raise HTTPException(status_code=410, detail="This nearby help request has expired")
        inserted, count = result
        return NearbyHelpResponseReceipt(
            request_id=request_id,
            responded=inserted,
            responder_count=count,
        )

    @app.post(
        "/api/citizen/nearby-help/{request_id}/resolve",
        response_model=ResolveNearbyHelpReceipt,
    )
    def resolve_nearby_help(
        request_id: str,
        request: ResolveNearbyHelpRequest,
    ) -> ResolveNearbyHelpReceipt:
        result = service().store.resolve_nearby_help(
            request_id=request_id,
            coordinator_name=request.coordinator_name,
            reason=request.reason,
        )
        if result is None:
            raise HTTPException(status_code=404, detail="Nearby help request not found or expired")
        created, resolved_at = result
        return ResolveNearbyHelpReceipt(
            request_id=request_id,
            resolved=created,
            resolved_at=resolved_at,
        )

    @app.get("/api/model/showcase")
    def model_showcase() -> dict[str, Any]:
        try:
            return get_model_showcase()
        except Exception as exc:
            raise HTTPException(
                status_code=503, detail=f"Trained model artifacts unavailable: {exc}"
            ) from exc

    @app.get("/api/model/simulate/{scenario}")
    def model_scenario_preview(scenario: str) -> dict[str, Any]:
        try:
            # Preview only: this inference does not create or broadcast an alert.
            return simulate_ml_scenario(scenario)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Model preview failed: {exc}") from exc

    @app.post("/api/model/predict")
    def model_what_if(request: ModelDemoRequest) -> dict[str, Any]:
        payload = request.model_dump(mode="json")
        try:
            # Interactive what-if prediction; it is not inserted into the
            # approval queue and cannot publish a public advisory.
            return predict_ml_input(payload)
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"Model prediction failed: {exc}") from exc

    return app


app = create_app()
