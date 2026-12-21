from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from backend.main import PrakritiOpsService, create_app


def _client(tmp_path):
    return TestClient(
        create_app(
            lambda: PrakritiOpsService(tmp_path / "nearby-help.sqlite")
        )
    )


def test_nearby_sos_requires_explicit_consent_and_coarsens_location(tmp_path):
    with _client(tmp_path) as client:
        response = client.post(
            "/api/citizen/report",
            json={
                "id": "help-1",
                "ward": "Dadar West",
                "report_type": "SOS",
                "region": "mumbai",
                "lat": 19.076123,
                "lng": 72.878432,
                "note": "Need help getting to a safe place.",
                "share_with_nearby": True,
            },
        )
        assert response.status_code == 200

        nearby = client.get(
            "/api/citizen/nearby-help",
            params={
                "region": "mumbai",
                "lat": 19.076,
                "lng": 72.878,
                "radius_m": 3000,
            },
        )
        assert nearby.status_code == 200
        request = nearby.json()[0]
        assert request["id"] == "help-1"
        assert request["lat"] == 19.076
        assert request["lng"] == 72.878
        assert request["responder_count"] == 0
        assert "expires_at" in request

        # The all-reports endpoint does not retain or re-publish exact GPS.
        report = client.get("/api/citizen/reports").json()[0]
        assert report["lat"] is None
        assert report["lng"] is None

        connection = client.app.state.prakritiops.store.connection
        expired = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
        connection.execute(
            "UPDATE nearby_help SET expires_at = ? WHERE id = ?",
            (expired, "help-1"),
        )
        connection.commit()
        after_expiry = client.get(
            "/api/citizen/nearby-help",
            params={
                "region": "mumbai",
                "lat": 19.076,
                "lng": 72.878,
                "radius_m": 3000,
            },
        )
        assert after_expiry.json() == []


def test_nearby_feed_is_region_and_radius_scoped_and_responses_are_idempotent(tmp_path):
    with _client(tmp_path) as client:
        client.post(
            "/api/citizen/report",
            json={
                "id": "help-near",
                "ward": "Dadar West",
                "report_type": "SOS",
                "region": "mumbai",
                "lat": 19.076,
                "lng": 72.878,
                "share_with_nearby": True,
            },
        )
        client.post(
            "/api/citizen/report",
            json={
                "id": "help-far",
                "ward": "Delhi NCR",
                "report_type": "SOS",
                "region": "delhi",
                "lat": 28.6139,
                "lng": 77.209,
                "share_with_nearby": True,
            },
        )

        nearby = client.get(
            "/api/citizen/nearby-help",
            params={
                "region": "mumbai",
                "lat": 19.076,
                "lng": 72.878,
                "radius_m": 1000,
            },
        ).json()
        assert [request["id"] for request in nearby] == ["help-near"]

        url = "/api/citizen/nearby-help/help-near/respond"
        first = client.post(url, json={"responder_id": "neighbor-device-01"})
        retry = client.post(url, json={"responder_id": "neighbor-device-01"})
        assert first.status_code == 200
        assert first.json() == {
            "request_id": "help-near",
            "responded": True,
            "responder_count": 1,
        }
        assert retry.json()["responded"] is False
        assert retry.json()["responder_count"] == 1


def test_four_people_can_share_one_nearby_sos_and_all_three_respond_without_gps(tmp_path):
    with _client(tmp_path) as client:
        report = client.post(
            "/api/citizen/report",
            json={
                "id": "four-person-help",
                "ward": "Dadar West",
                "report_type": "SOS",
                "region": "mumbai",
                "note": "I need help getting to a safe place.",
                "share_with_nearby": True,
            },
        )
        assert report.status_code == 200

        # Three other nearby devices poll the shared feed and each sees it.
        for index in range(1, 4):
            feed = client.get(
                "/api/citizen/nearby-help",
                params={
                    "region": "mumbai",
                    "ward": "Dadar West",
                },
            )
            assert feed.status_code == 200
            assert any(request["id"] == "four-person-help" for request in feed.json())
            response = client.post(
                "/api/citizen/nearby-help/four-person-help/respond",
                json={"responder_id": f"nearby-device-{index:02d}"},
            )
            assert response.status_code == 200

        final_feed = client.get(
            "/api/citizen/nearby-help",
            params={"region": "mumbai", "ward": "Dadar West"},
        )
        request = next(item for item in final_feed.json() if item["id"] == "four-person-help")
        assert request["responder_count"] == 3


def test_nearby_help_opt_in_supports_ward_only_without_gps(tmp_path):
    with _client(tmp_path) as client:
        no_consent = client.post(
            "/api/citizen/report",
            json={
                "id": "help-no-consent",
                "ward": "Dadar West",
                "report_type": "SOS",
                "region": "mumbai",
                "lat": 19.076,
                "lng": 72.878,
            },
        )
        missing_location = client.post(
            "/api/citizen/report",
            json={
                "id": "help-no-location",
                "ward": "Dadar West",
                "report_type": "SOS",
                "region": "mumbai",
                "share_with_nearby": True,
            },
        )
        assert no_consent.status_code == 200
        assert missing_location.status_code == 200
        same_ward = client.get(
            "/api/citizen/nearby-help",
            params={"region": "mumbai", "ward": "Dadar West"},
        )
        other_ward = client.get(
            "/api/citizen/nearby-help",
            params={"region": "mumbai", "ward": "Bandra East"},
        )
        assert same_ward.status_code == 200
        assert [request["id"] for request in same_ward.json()] == ["help-no-location"]
        assert other_ward.json() == []
        assert client.get(
            "/api/citizen/nearby-help", params={"region": "mumbai"}
        ).status_code == 422
        assert client.get(
            "/api/citizen/nearby-help",
            params={"region": "mumbai", "lat": 19.076, "lng": 72.878},
        ).json() == []
