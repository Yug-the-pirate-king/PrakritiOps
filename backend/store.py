"""Small SQLite application store for alerts, citizen reports, and append-only audit."""

from __future__ import annotations

import json
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.schemas import AuditEntry, CitizenReport, DraftAlert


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
        return cursor.rowcount == 1

    def list_reports(self) -> list[CitizenReport]:
        with self._lock:
            rows = self._connection.execute(
                "SELECT payload FROM citizen_reports ORDER BY timestamp DESC"
            ).fetchall()
        return [CitizenReport.model_validate_json(row["payload"]) for row in rows]

    def close(self) -> None:
        with self._lock:
            self._connection.close()
