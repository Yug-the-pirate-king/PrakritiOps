from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import PrakritiOpsService, create_app


def test_coordinator_can_show_and_run_trained_models(tmp_path):
    app = create_app(lambda: PrakritiOpsService(tmp_path / "model-showcase.sqlite"))
    with TestClient(app) as client:
        showcase_response = client.get("/api/model/showcase")
        assert showcase_response.status_code == 200
        showcase = showcase_response.json()
        assert showcase["artifacts_loaded"]["severity_classifier"] is True
        assert showcase["artifacts_loaded"]["risk_regressor"] is True
        assert showcase["artifacts_loaded"]["isolation_forest"] is True
        assert showcase["dataset"]["total_samples"] == 4000
        assert showcase["models"][0]["accuracy"] > 0.9
        assert showcase["feature_importances"][0]["name"] == "heat_index_c"
        assert "field-performance guarantees" in showcase["evaluation_note"]
        assert "false_alarm_rain_spike" in showcase["scenarios"]

        demo = client.get("/api/model/simulate/false_alarm_rain_spike")
        assert demo.status_code == 200
        assert demo.json()["is_false_alarm_risk"] is True
        assert demo.json()["anomaly_reasons"]

        what_if = client.post(
            "/api/model/predict",
            json={
                "location": "Coordinator what-if input",
                "region": "delhi",
                "raw_metrics": {
                    "temperature_c": 45,
                    "humidity_pct": 25,
                    "aqi": 210,
                    "pm2_5": 95,
                    "rainfall_rate_mm_hr": 0,
                },
            },
        )
        assert what_if.status_code == 200
        assert 0 <= what_if.json()["risk_score"] <= 100
        assert what_if.json()["model_version"] == showcase["model_version"]
        # A model preview is inference only: it does not make a live alert.
        assert client.get("/api/alerts/live").json() == []
