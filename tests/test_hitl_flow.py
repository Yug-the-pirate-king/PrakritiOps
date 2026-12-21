from __future__ import annotations

import sqlite3

import pytest
from fastapi.testclient import TestClient

from backend import main as api
from backend.main import PrakritiOpsService, create_app
from backend.schemas import HazardSignal, HumanDecision


def _app(tmp_path):
    db_path = tmp_path / "prakritiops.sqlite"
    return create_app(lambda: PrakritiOpsService(db_path))


def test_live_cycle_uses_ml_service_contract(tmp_path, monkeypatch):
    monkeypatch.setattr(
        api,
        "get_hyperlocal_signal",
        lambda region: {
            "location": "Delhi NCR",
            "region": region,
            "hazard_type": "HEAT",
            "severity_tier": "EMERGENCY",
            "risk_score": 76,
            "confidence_score": 0.82,
            "is_false_alarm_risk": False,
            "raw_metrics": {"data_source": "open-meteo-forecast"},
        },
    )
    with TestClient(_app(tmp_path)) as client:
        response = client.post("/api/trigger-cycle", json={"region": "delhi"})
        assert response.status_code == 200
        assert response.json()["hazard_type"] == "HEAT"
        assert response.json()["status"] == "PENDING_APPROVAL"


def test_default_app_starts_and_warms_demo_model(tmp_path, monkeypatch):
    monkeypatch.setenv("PRAKRITIOPS_DB_PATH", str(tmp_path / "startup.sqlite"))
    with TestClient(api.create_app()) as client:
        assert client.get("/health").json()["status"] == "ok"


def test_emergency_requires_human_approval_and_audits_edit(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        response = client.post(
            "/api/chaos-simulate", json={"scenario": "delhi_flash_flood"}
        )
        assert response.status_code == 200
        alert = response.json()
        assert alert["status"] == "PENDING_APPROVAL"
        assert len(alert["resident_steps"]) <= 3
        assert len(alert["hindi_resident_steps"]) == 3
        assert len(alert["marathi_commuter_steps"]) == 3
        assert alert["translation_status"] == "PENDING_HUMAN_REVIEW"
        assert "not an official warning" in alert["english_summary"]
        assert "समीक्षा लंबित" in alert["hindi_summary"]
        assert client.get("/api/alerts/live").json() == []
        assert len(client.get("/api/pending-approvals").json()) == 1

        decision = client.post(
            "/api/decide",
            json={
                "thread_id": alert["thread_id"],
                "action": "EDIT",
                "edited_resident_steps": [
                    "Move to higher ground and follow local-authority directions."
                ],
                "coordinator_name": "Demo coordinator",
                "reason": "Clarified the local response.",
            },
        )
        assert decision.status_code == 200
        assert decision.json()["status"] == "APPROVED"
        assert decision.json()["resident_steps"][0].startswith("Move to higher ground")
        assert client.get("/api/pending-approvals").json() == []
        live = client.get("/api/alerts/live").json()
        assert [item["thread_id"] for item in live] == [alert["thread_id"]]
        audit = client.get("/api/audit-log").json()
        assert audit[0]["action"] == "EDIT_APPROVED"
        assert audit[0]["coordinator_name"] == "Demo coordinator"


def test_false_alarm_is_queued_for_human_rejection(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        alert = client.post(
            "/api/chaos-simulate", json={"scenario": "delhi_false_alarm"}
        ).json()
        assert alert["status"] == "PENDING_APPROVAL"
        assert alert["is_false_alarm_risk"] is True
        response = client.post(
            "/api/decide",
            json={
                "thread_id": alert["thread_id"],
                "action": "REJECT",
                "coordinator_name": "Demo coordinator",
                "reason": "Conflicting sensor readings; rejected as a false alarm.",
            },
        )
        assert response.status_code == 200
        assert response.json()["status"] == "REJECTED"
        assert client.get("/api/alerts/live").json() == []
        actions = {entry["action"] for entry in client.get("/api/audit-log").json()}
        assert {"DRAFTED", "REJECTED"} <= actions


def test_approve_and_checkpoint_survive_service_restart(tmp_path):
    db_path = tmp_path / "prakritiops.sqlite"
    first_service = PrakritiOpsService(db_path)
    alert = first_service.trigger(
        HazardSignal(
            location="Jalgaon, North Maharashtra",
            region="north_maharashtra",
            hazard_type="WATER_SHORTAGE",
            severity_tier="EMERGENCY",
            risk_score=82,
            confidence_score=0.88,
            is_false_alarm_risk=False,
            raw_metrics={},
        )
    )
    thread_id = alert.thread_id
    first_service.close()

    second_service = PrakritiOpsService(db_path)
    try:
        assert second_service.store.get_alert(thread_id).status == "PENDING_APPROVAL"
        approved = second_service.decide(
            HumanDecision(
                thread_id=thread_id,
                action="APPROVE",
                coordinator_name="Restart test",
                reason="Verified against local authority guidance.",
            )
        )
        assert approved.status == "APPROVED"
        assert any(entry.action == "APPROVED" for entry in second_service.store.list_audit())
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            second_service.store.connection.execute(
                "UPDATE audit_logs SET reason = 'tampered' WHERE thread_id = ?",
                (thread_id,),
            )
    finally:
        second_service.close()


def test_routine_alert_auto_publishes_without_emergency_gate(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        emergency = client.post(
            "/api/chaos-simulate", json={"scenario": "delhi_false_alarm"}
        ).json()
        # Reuse the route through the service with an explicit routine signal.
        signal = {
            "location": "Delhi NCR",
            "region": "delhi",
            "hazard_type": "AIR_QUALITY",
            "severity_tier": "ROUTINE",
            "risk_score": 20,
            "confidence_score": 0.9,
            "is_false_alarm_risk": False,
            "raw_metrics": {},
        }
        routine = client.app.state.prakritiops.trigger(HazardSignal(**signal))
        assert routine.status == "AUTO_PUBLISHED"
        assert routine.thread_id != emergency["thread_id"]
        assert len(client.get("/api/alerts/live").json()) == 1


def test_offline_report_sync_is_idempotent(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        report = {
            "id": "offline-report-1",
            "ward": "Ward 4",
            "report_type": "ROAD_BLOCKED",
            "note": "Water over the underpass.",
            "created_offline": True,
            "timestamp": "2026-01-15T10:00:00Z",
        }
        first = client.post("/api/citizen/report", json=report)
        retry = client.post("/api/citizen/report", json=report)
        assert first.status_code == 200 and first.json()["duplicate"] is False
        assert retry.status_code == 200 and retry.json()["duplicate"] is True
        assert len(client.get("/api/citizen/reports").json()) == 1


def test_mumbai_chaos_scenarios_and_false_alarm(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        flood = client.post(
            "/api/chaos-simulate", json={"scenario": "mumbai_flash_flood"}
        )
        assert flood.status_code == 200
        flood_data = flood.json()
        assert flood_data["region"] == "mumbai"
        assert flood_data["status"] == "PENDING_APPROVAL"

        false_alarm = client.post(
            "/api/chaos-simulate", json={"scenario": "mumbai_false_alarm"}
        )
        assert false_alarm.status_code == 200
        fa_data = false_alarm.json()
        assert fa_data["region"] == "mumbai"
        assert fa_data["is_false_alarm_risk"] is True
        assert len(fa_data["agent_trace"]) >= 3


def test_daily_status_aqi_scenario_and_citizen_advisory_conversion(tmp_path):
    with TestClient(_app(tmp_path)) as client:
        # 1. Daily status works for Mumbai, Delhi, and North Maharashtra
        mum = client.get("/api/daily-status?region=mumbai")
        assert mum.status_code == 200
        assert mum.json()["region"] == "mumbai"
        assert mum.json()["commuter_tip_en"]

        del_status = client.get("/api/daily-status?region=delhi")
        assert del_status.status_code == 200
        assert "N95" in del_status.json()["commuter_tip_en"]

        # 2. Delhi severe AQI + heatwave chaos scenario
        aqi_heat = client.post(
            "/api/chaos-simulate", json={"scenario": "delhi_aqi_heatwave"}
        )
        assert aqi_heat.status_code == 200
        assert aqi_heat.json()["hazard_type"] == "AIR_QUALITY"
        assert aqi_heat.json()["status"] == "PENDING_APPROVAL"
        assert len(aqi_heat.json()["agent_trace"]) >= 3

        # 3. Citizen report -> 1-click Commuter Advisory conversion
        report = {
            "id": "rep-loop-1",
            "ward": "Mumbai - Dadar / Hindmata (Central Mumbai)",
            "report_type": "ROAD_BLOCKED",
            "note": "Underpass flooded 2.5 ft",
            "created_offline": True,
            "timestamp": "2026-12-21T05:30:00Z",
        }
        assert client.post("/api/citizen/report", json=report).status_code == 200

        converted = client.post(
            "/api/citizen/convert-advisory",
            json={"report_id": "rep-loop-1", "coordinator_name": "Krish"},
        )
        assert converted.status_code == 200
        adv = converted.json()
        assert adv["status"] == "APPROVED"
        assert adv["region"] == "mumbai"
        assert "AVOID" in adv["commuter_steps"][0]

        live_ids = {item["thread_id"] for item in client.get("/api/alerts/live").json()}
        assert adv["thread_id"] in live_ids
        audit_actions = {entry["action"] for entry in client.get("/api/audit-log").json()}
        assert "CONVERTED_TO_ADVISORY" in audit_actions
