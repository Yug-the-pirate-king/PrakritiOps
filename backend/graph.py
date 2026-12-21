"""LangGraph HITL workflow: assess, draft, route, and gate emergency broadcasts."""

from __future__ import annotations

import sqlite3
from typing import Any, TypedDict

from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.graph import END, START, StateGraph

from backend.playbooks import build_draft, build_emergency_draft
from backend.schemas import DraftAlert, HazardSignal
from backend.store import SQLiteStore


class AlertState(TypedDict, total=False):
    signal: dict[str, Any]
    thread_id: str
    draft: dict[str, Any]
    status: str
    human_decision: dict[str, Any] | None


def _alert_payload(state: AlertState) -> DraftAlert:
    return DraftAlert.model_validate(state["draft"])


def build_graph(
    store: SQLiteStore,
    checkpoint_connection: sqlite3.Connection,
):
    """Compile the graph with a persistent SQLite saver and approval interrupt."""
    saver = SqliteSaver(checkpoint_connection)
    saver.setup()

    def ingest_and_assess(state: AlertState) -> dict[str, Any]:
        signal = HazardSignal.model_validate(state["signal"])
        return {"signal": signal.model_dump(mode="json"), "status": "ASSESSED"}

    def playbook_generator(state: AlertState) -> dict[str, Any]:
        signal = HazardSignal.model_validate(state["signal"])
        thread_id = state["thread_id"]
        draft = (
            build_emergency_draft(signal, thread_id)
            if signal.severity_tier == "EMERGENCY"
            else build_draft(signal, thread_id)
        )
        result = draft.model_dump(mode="json")
        store.upsert_alert(draft)
        store.append_audit(
            draft,
            action="DRAFTED",
            reason=(
                "Emergency draft paused for coordinator approval."
                if signal.severity_tier == "EMERGENCY"
                else "Routine draft created for automatic publication."
            ),
        )
        return {"draft": result, "status": "DRAFTED"}

    def route(state: AlertState) -> str:
        signal = HazardSignal.model_validate(state["signal"])
        return "auto_publish_node" if signal.severity_tier == "ROUTINE" else "broadcast_node"

    def auto_publish_node(state: AlertState) -> dict[str, Any]:
        alert = _alert_payload(state).model_copy(update={"status": "AUTO_PUBLISHED"})
        store.upsert_alert(alert)
        store.append_audit(alert, action="AUTO_PUBLISHED", reason="Routine alert auto-published.")
        return {"draft": alert.model_dump(mode="json"), "status": "AUTO_PUBLISHED"}

    def broadcast_node(state: AlertState) -> dict[str, Any]:
        decision = state.get("human_decision")
        if not decision:
            raise ValueError("Emergency broadcast requires an explicit human decision")
        alert = _alert_payload(state)
        action = decision["action"]
        if action == "REJECT":
            alert = alert.model_copy(update={"status": "REJECTED"})
            audit_action = "REJECTED"
        else:
            updates: dict[str, Any] = {"status": "APPROVED"}
            if action == "EDIT":
                if decision.get("edited_resident_steps"):
                    updates["resident_steps"] = decision["edited_resident_steps"]
                if decision.get("edited_text"):
                    updates["english_summary"] = decision["edited_text"]
            alert = alert.model_copy(update=updates)
            audit_action = "EDIT_APPROVED" if action == "EDIT" else "APPROVED"
        store.upsert_alert(alert)
        store.append_audit(
            alert,
            action=audit_action,
            coordinator_name=decision["coordinator_name"],
            reason=decision.get("reason", ""),
        )
        return {"draft": alert.model_dump(mode="json"), "status": alert.status}

    builder = StateGraph(AlertState)
    builder.add_node("ingest_and_assess", ingest_and_assess)
    builder.add_node("playbook_generator", playbook_generator)
    builder.add_node("routing_gate", lambda state: {"status": "ROUTING"})
    builder.add_node("auto_publish_node", auto_publish_node)
    builder.add_node("broadcast_node", broadcast_node)
    builder.add_edge(START, "ingest_and_assess")
    builder.add_edge("ingest_and_assess", "playbook_generator")
    builder.add_edge("playbook_generator", "routing_gate")
    builder.add_conditional_edges(
        "routing_gate",
        route,
        {
            "auto_publish_node": "auto_publish_node",
            "broadcast_node": "broadcast_node",
        },
    )
    builder.add_edge("auto_publish_node", END)
    builder.add_edge("broadcast_node", END)
    return builder.compile(
        checkpointer=saver,
        interrupt_before=["broadcast_node"],
    )
