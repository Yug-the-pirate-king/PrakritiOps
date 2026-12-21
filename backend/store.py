"""Small SQLite application store for alerts, citizen reports, and append-only audit."""

from __future__ import annotations

import json
import math
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from backend.schemas import (
    AuditEntry,
    CitizenReport,
    DraftAlert,
    NearbyHelpRequest,
    Region,
)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class SQLiteStore:
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._connection = sqlite3.connect(
            self.db_path, check_same_thread=False, timeout=10.0
        )
        self._connection.row_factory = sqlite3.Row
        with self._lock:
            self._connection.execute("PRAGMA journal_mode=WAL")
            self._connection.execute("PRAGMA foreign_keys=ON")
            self._connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS alerts (
                    thread_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    region TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    payload TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_alerts_status_created
                    ON alerts(status, created_at);
                CREATE TABLE IF NOT EXISTS audit_logs (
                    id TEXT PRIMARY KEY,
                    thread_id TEXT NOT NULL,
                    action TEXT NOT NULL,
                    status TEXT NOT NULL,
                    coordinator_name TEXT,
                    reason TEXT NOT NULL DEFAULT '',
                    timestamp TEXT NOT NULL,
                    alert TEXT NOT NULL,
                    UNIQUE(thread_id, action)
                );
                CREATE TABLE IF NOT EXISTS citizen_reports (
                    id TEXT PRIMARY KEY,
                    ward TEXT NOT NULL,
                    report_type TEXT NOT NULL,
                    note TEXT NOT NULL,
                    created_offline INTEGER NOT NULL,
                    timestamp TEXT NOT NULL,
                    payload TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_reports_timestamp
                    ON citizen_reports(timestamp);
                CREATE TABLE IF NOT EXISTS nearby_help (
                    id TEXT PRIMARY KEY,
                    report_id TEXT NOT NULL UNIQUE,
                    region TEXT NOT NULL,
                    ward TEXT NOT NULL,
                    message TEXT NOT NULL,
                    latitude REAL NOT NULL,
                    longitude REAL NOT NULL,
                    created_at TEXT NOT NULL,
                    expires_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_nearby_help_region_expiry
                    ON nearby_help(region, expires_at);
                CREATE TABLE IF NOT EXISTS nearby_help_responses (
                    request_id TEXT NOT NULL REFERENCES nearby_help(id) ON DELETE CASCADE,
                    responder_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    PRIMARY KEY(request_id, responder_id)
                );
                CREATE TABLE IF NOT EXISTS nearby_help_resolutions (
                    request_id TEXT PRIMARY KEY,
                    coordinator_name TEXT NOT NULL,
                    reason TEXT NOT NULL DEFAULT '',
                    resolved_at TEXT NOT NULL
                );
                CREATE TRIGGER IF NOT EXISTS audit_logs_no_update
                BEFORE UPDATE ON audit_logs
                BEGIN
                    SELECT RAISE(ABORT, 'audit_logs is append-only');
                END;
                CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete
                BEFORE DELETE ON audit_logs
                BEGIN
                    SELECT RAISE(ABORT, 'audit_logs is append-only');
                END;
                """
            )
            self._connection.commit()

    @property
    def connection(self) -> sqlite3.Connection:
        return self._connection

    def upsert_alert(self, alert: DraftAlert | dict[str, Any]) -> None:
        payload = alert.model_dump(mode="json") if isinstance(alert, DraftAlert) else alert
        with self._lock, self._connection:
            self._connection.execute(
                """
                INSERT INTO alerts(thread_id, status, region, created_at, payload)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(thread_id) DO UPDATE SET
                    status=excluded.status, region=excluded.region, payload=excluded.payload
                """,
                (
                    payload["thread_id"],
                    payload["status"],
                    payload["region"],
                    payload["created_at"],
                    json.dumps(payload, ensure_ascii=False),
                ),
            )

    def get_alert(self, thread_id: str) -> DraftAlert | None:
        with self._lock:
            row = self._connection.execute(
                "SELECT payload FROM alerts WHERE thread_id = ?", (thread_id,)
            ).fetchone()
        return DraftAlert.model_validate_json(row["payload"]) if row else None

    def list_alerts(self, statuses: tuple[str, ...]) -> list[DraftAlert]:
        if not statuses:
            return []
        placeholders = ",".join("?" for _ in statuses)
        with self._lock:
            rows = self._connection.execute(
                f"SELECT payload FROM alerts WHERE status IN ({placeholders}) "
                "ORDER BY created_at DESC",
                statuses,
            ).fetchall()
        return [DraftAlert.model_validate_json(row["payload"]) for row in rows]

    def append_audit(
        self,
        alert: DraftAlert,
        action: str,
        coordinator_name: str | None = None,
        reason: str = "",
    ) -> None:
        payload = alert.model_dump(mode="json")
        with self._lock, self._connection:
            self._connection.execute(
                """
                INSERT OR IGNORE INTO audit_logs
                    (id, thread_id, action, status, coordinator_name, reason, timestamp, alert)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid5(uuid.NAMESPACE_URL, f"{alert.thread_id}:{action}")),
                    alert.thread_id,
                    action,
                    alert.status,
                    coordinator_name,
                    reason,
                    utc_now(),
                    json.dumps(payload, ensure_ascii=False),
                ),
            )

    def list_audit(self) -> list[AuditEntry]:
        with self._lock:
            rows = self._connection.execute(
                "SELECT * FROM audit_logs ORDER BY timestamp DESC, id DESC"
            ).fetchall()
        entries: list[AuditEntry] = []
        for row in rows:
            alert = json.loads(row["alert"])
            entries.append(
                AuditEntry(
                    id=row["id"],
                    thread_id=row["thread_id"],
                    action=row["action"],
                    status=row["status"],
                    ward=alert["ward"],
                    hazard_type=alert["hazard_type"],
                    coordinator_name=row["coordinator_name"],
                    reason=row["reason"],
                    timestamp=row["timestamp"],
                    alert=alert,
                )
            )
        return entries

    def save_report(self, report: CitizenReport) -> bool:
        payload = report.model_dump(mode="json")
        # Precise coordinates are used only to create a coarse, short-lived
        # nearby-help pin. They are not retained in the general report feed.
        payload["lat"] = None
        payload["lng"] = None
        payload["share_with_nearby"] = False
        with self._lock, self._connection:
            cursor = self._connection.execute(
                """
                INSERT OR IGNORE INTO citizen_reports
                    (id, ward, report_type, note, created_offline, timestamp, payload)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    report.id,
                    report.ward,
                    report.report_type,
                    report.note,
                    int(report.created_offline),
                    report.timestamp.isoformat(),
                    json.dumps(payload, ensure_ascii=False),
                ),
            )
            if (
                cursor.rowcount == 1
                and report.share_with_nearby
                and report.report_type == "SOS"
                and report.region is not None
            ):
                now = datetime.now(timezone.utc)
                created_at = now.isoformat()
                expires_at = (now + timedelta(minutes=30)).isoformat()
                self._connection.execute("DELETE FROM nearby_help WHERE expires_at <= ?", (created_at,))
                # Three decimal places is a neighborhood-scale location,
                # rather than the precise device coordinates.
                ward_centers = {
                    "mumbai": (19.018, 72.848),
                    "delhi": (28.645, 77.217),
                    "north_maharashtra": (21.008, 75.563),
                }
                fallback_lat, fallback_lng = ward_centers[str(report.region)]
                coarse_lat = round(report.lat, 3) if report.lat is not None else fallback_lat
                coarse_lng = round(report.lng, 3) if report.lng is not None else fallback_lng
                self._connection.execute(
                    """
                    INSERT OR IGNORE INTO nearby_help
                        (id, report_id, region, ward, message, latitude, longitude, created_at, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        report.id,
                        report.id,
                        report.region,
                        report.ward,
                        report.note.strip()[:240] or "A neighbor is requesting urgent help.",
                        coarse_lat,
                        coarse_lng,
                        created_at,
                        expires_at,
                    ),
                )
        return cursor.rowcount == 1

    def list_reports(self) -> list[CitizenReport]:
        with self._lock:
            rows = self._connection.execute(
                "SELECT payload FROM citizen_reports ORDER BY timestamp DESC"
            ).fetchall()
        return [CitizenReport.model_validate_json(row["payload"]) for row in rows]

    @staticmethod
    def _distance_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
        earth_radius_m = 6_371_000
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lng2 - lng1)
        value = (
            math.sin(delta_phi / 2) ** 2
            + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
        )
        return round(earth_radius_m * 2 * math.atan2(math.sqrt(value), math.sqrt(1 - value)))

    def list_nearby_help(
        self,
        region: Region,
        lat: float | None = None,
        lng: float | None = None,
        ward: str | None = None,
        radius_m: int = 3000,
        limit: int = 50,
        include_all: bool = False,
    ) -> list[NearbyHelpRequest]:
        if (lat is None) != (lng is None):
            raise ValueError("lat and lng must be supplied together")
        if not include_all and lat is None and not ward:
            return []
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connection:
            self._connection.execute("DELETE FROM nearby_help WHERE expires_at <= ?", (now,))
            rows = self._connection.execute(
                """
                SELECT h.*,
                    (SELECT COUNT(*) FROM nearby_help_responses r WHERE r.request_id = h.id)
                    AS responder_count
                FROM nearby_help h
                WHERE h.region = ? AND h.expires_at > ?
                  AND NOT EXISTS (
                    SELECT 1 FROM nearby_help_resolutions closed WHERE closed.request_id = h.id
                  )
                ORDER BY h.created_at DESC
                LIMIT ?
                """,
                (region, now, limit),
            ).fetchall()

        results: list[NearbyHelpRequest] = []
        for row in rows:
            distance = None
            if lat is not None and lng is not None:
                if row["latitude"] is None or row["longitude"] is None:
                    if not include_all:
                        continue
                else:
                    distance = self._distance_meters(lat, lng, row["latitude"], row["longitude"])
                    same_ward = bool(ward) and row["ward"].casefold() == ward.casefold()
                    if not include_all and distance > radius_m and not same_ward:
                        continue
                    distance = round(distance / 100) * 100
            elif not include_all and row["ward"].casefold() != ward.casefold():
                continue
            results.append(
                NearbyHelpRequest(
                    id=row["id"],
                    region=row["region"],
                    ward=row["ward"],
                    message=row["message"],
                    lat=row["latitude"],
                    lng=row["longitude"],
                    distance_m=distance,
                    responder_count=row["responder_count"],
                    created_at=row["created_at"],
                    expires_at=row["expires_at"],
                )
            )
        return results

    def respond_to_nearby_help(self, request_id: str, responder_id: str) -> tuple[bool, int] | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connection:
            request = self._connection.execute(
                """
                SELECT id FROM nearby_help h
                WHERE h.id = ? AND h.expires_at > ?
                  AND NOT EXISTS (
                    SELECT 1 FROM nearby_help_resolutions closed WHERE closed.request_id = h.id
                  )
                """,
                (request_id, now),
            ).fetchone()
            if request is None:
                return None
            cursor = self._connection.execute(
                """
                INSERT OR IGNORE INTO nearby_help_responses(request_id, responder_id, created_at)
                VALUES (?, ?, ?)
                """,
                (request_id, responder_id, now),
            )
            count = self._connection.execute(
                "SELECT COUNT(*) FROM nearby_help_responses WHERE request_id = ?",
                (request_id,),
            ).fetchone()[0]
        return cursor.rowcount == 1, count

    def resolve_nearby_help(
        self,
        request_id: str,
        coordinator_name: str,
        reason: str = "",
    ) -> tuple[bool, str] | None:
        now = datetime.now(timezone.utc).isoformat()
        with self._lock, self._connection:
            exists = self._connection.execute(
                "SELECT id FROM nearby_help WHERE id = ? AND expires_at > ?",
                (request_id, now),
            ).fetchone()
            if exists is None:
                return None
            previous = self._connection.execute(
                "SELECT resolved_at FROM nearby_help_resolutions WHERE request_id = ?",
                (request_id,),
            ).fetchone()
            if previous is not None:
                return False, previous["resolved_at"]
            cursor = self._connection.execute(
                """
                INSERT OR IGNORE INTO nearby_help_resolutions
                    (request_id, coordinator_name, reason, resolved_at)
                VALUES (?, ?, ?, ?)
                """,
                (request_id, coordinator_name.strip(), reason.strip()[:240], now),
            )
        return cursor.rowcount == 1, now

    def close(self) -> None:
        with self._lock:
            self._connection.close()
