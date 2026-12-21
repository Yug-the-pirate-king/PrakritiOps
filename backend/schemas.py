"""Shared API contracts for PrakritiOps."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import StrEnum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Region(StrEnum):
    MUMBAI = "mumbai"
    DELHI = "delhi"
    NORTH_MAHARASHTRA = "north_maharashtra"


class HazardType(StrEnum):
    HEAT = "HEAT"
    FLOOD = "FLOOD"
    AIR_QUALITY = "AIR_QUALITY"
    DROUGHT = "DROUGHT"
    WATER_SHORTAGE = "WATER_SHORTAGE"


class SeverityTier(StrEnum):
    ROUTINE = "ROUTINE"
    EMERGENCY = "EMERGENCY"


class AlertStatus(StrEnum):
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    AUTO_PUBLISHED = "AUTO_PUBLISHED"


class DecisionAction(StrEnum):
    APPROVE = "APPROVE"
    EDIT = "EDIT"
    REJECT = "REJECT"


class CitizenReportType(StrEnum):
    SOS = "SOS"
    ROAD_BLOCKED = "ROAD_BLOCKED"
    WATER_SHORTAGE = "WATER_SHORTAGE"
    SAFE = "SAFE"


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="forbid", use_enum_values=True)


class HazardSignal(ContractModel):
    location: str = Field(min_length=1, max_length=160)
    region: Region
    hazard_type: HazardType
    severity_tier: SeverityTier
    risk_score: int = Field(ge=0, le=100)
    confidence_score: float = Field(ge=0, le=1)
    is_false_alarm_risk: bool = False
    raw_metrics: dict[str, Any] = Field(default_factory=dict)


class DraftAlert(ContractModel):
    thread_id: str
    status: AlertStatus
    region: Region
    ward: str
    hazard_type: HazardType
    severity_tier: SeverityTier
    risk_score: int = Field(ge=0, le=100)
    resident_steps: list[str] = Field(min_length=1, max_length=3)
    commuter_steps: list[str] = Field(min_length=1, max_length=3)
    coordinator_steps: list[str] = Field(min_length=1, max_length=3)
    hindi_resident_steps: list[str] = Field(min_length=1, max_length=3)
    hindi_commuter_steps: list[str] = Field(min_length=1, max_length=3)
    marathi_resident_steps: list[str] = Field(min_length=1, max_length=3)
    marathi_commuter_steps: list[str] = Field(min_length=1, max_length=3)
    english_summary: str = Field(min_length=1, max_length=500)
    hindi_summary: str = Field(min_length=1, max_length=500)
    marathi_summary: str = Field(min_length=1, max_length=500)
    ml_confidence: float = Field(ge=0, le=1)
    is_false_alarm_risk: bool
    false_alarm_reason: str | None = None
    agent_trace: list[str] = Field(default_factory=list)
    raw_metrics: dict[str, Any] = Field(default_factory=dict)
    translation_status: Literal["PENDING_HUMAN_REVIEW"] = "PENDING_HUMAN_REVIEW"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @field_validator(
        "resident_steps",
        "commuter_steps",
        "coordinator_steps",
        "hindi_resident_steps",
        "hindi_commuter_steps",
        "marathi_resident_steps",
        "marathi_commuter_steps",
    )
    @classmethod
    def validate_steps(cls, steps: list[str]) -> list[str]:
        cleaned = [step.strip() for step in steps]
        if any(not step or len(step) > 300 for step in cleaned):
            raise ValueError("Steps must be non-empty and at most 300 characters")
        return cleaned


class HumanDecision(ContractModel):
    thread_id: str = Field(min_length=1, max_length=100)
    action: DecisionAction
    edited_resident_steps: list[str] | None = Field(default=None, max_length=3)
    edited_text: str | None = Field(default=None, max_length=1000)
    coordinator_name: str = Field(min_length=1, max_length=120)
    reason: str = Field(default="", max_length=1000)

    @field_validator("coordinator_name")
    @classmethod
    def coordinator_name_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("coordinator_name cannot be blank")
        return value.strip()

    @model_validator(mode="after")
    def edit_must_include_content(self) -> "HumanDecision":
        if self.action == DecisionAction.EDIT and not (
            self.edited_resident_steps or (self.edited_text and self.edited_text.strip())
        ):
            raise ValueError("EDIT requires edited_resident_steps or edited_text")
        return self


class CitizenReport(ContractModel):
    id: str = Field(min_length=1, max_length=100)
    ward: str = Field(min_length=1, max_length=160)
    report_type: CitizenReportType
    region: Region | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    note: str = Field(default="", max_length=2000)
    created_offline: bool = False
    share_with_nearby: bool = False
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @model_validator(mode="after")
    def nearby_help_requires_opt_in_and_location(self) -> "CitizenReport":
        if self.share_with_nearby:
            if self.report_type != CitizenReportType.SOS:
                raise ValueError("Only SOS reports can be shared as nearby help requests")
            if self.region is None:
                raise ValueError("Nearby SOS sharing requires a region")
            if (self.lat is None) != (self.lng is None):
                raise ValueError("Nearby SOS GPS coordinates must be supplied together")
        return self


class NearbyHelpRequest(ContractModel):
    id: str
    region: Region
    ward: str
    message: str
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    distance_m: int | None = Field(default=None, ge=0)
    responder_count: int = Field(default=0, ge=0)
    created_at: datetime
    expires_at: datetime


class NearbyHelpResponse(ContractModel):
    responder_id: str = Field(min_length=8, max_length=100)


class NearbyHelpResponseReceipt(ContractModel):
    request_id: str
    responded: bool
    responder_count: int = Field(ge=0)


class TriggerCycleRequest(ContractModel):
    region: Region = Region.MUMBAI


class ModelDemoRequest(ContractModel):
    location: str = Field(default="Interactive what-if", min_length=1, max_length=160)
    region: Region
    raw_metrics: dict[str, Any] = Field(default_factory=dict)


class ChaosSimulationRequest(ContractModel):
    scenario: Literal[
        "mumbai_flash_flood",
        "mumbai_false_alarm",
        "mumbai_heat_humidity",
        "delhi_flash_flood",
        "delhi_false_alarm",
        "delhi_aqi_heatwave",
        "maharashtra_water_crisis",
    ]


class ConvertAdvisoryRequest(ContractModel):
    report_id: str = Field(min_length=1, max_length=100)
    coordinator_name: str = Field(default="Ward Coordinator", min_length=1, max_length=120)


class DailyWardStatus(ContractModel):
    region: Region
    ward: str
    hazard_type: HazardType
    risk_score: int = Field(ge=0, le=100)
    temp_c: float
    humidity_pct: float
    aqi: float
    pm2_5: float
    soil_moisture: float | None = None
    resident_tip_en: str
    resident_tip_hi: str
    resident_tip_mr: str
    commuter_tip_en: str
    commuter_tip_hi: str
    commuter_tip_mr: str
    source: str
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class AuditEntry(ContractModel):
    id: str
    thread_id: str
    action: str
    status: AlertStatus
    ward: str
    hazard_type: HazardType
    coordinator_name: str | None = None
    reason: str = ""
    timestamp: datetime
    alert: dict[str, Any]


class CitizenReportReceipt(ContractModel):
    report: CitizenReport
    duplicate: bool = False
