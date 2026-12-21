"""FastAPI application for PrakritiOps."""

from __future__ import annotations

import os
import sqlite3
import threading
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Callable

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.graph import build_graph
from backend.ml_bridge import get_hyperlocal_signal, warm_up_models
from backend.schemas import (
    AlertStatus,
    AuditEntry,
    ChaosSimulationRequest,
    CitizenReport,
    CitizenReportReceipt,
    DraftAlert,
    HazardSignal,
    HumanDecision,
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

    @app.get("/api/citizen/reports", response_model=list[CitizenReport])
    def citizen_reports() -> list[CitizenReport]:
        return service().store.list_reports()

    return app


app = create_app()
