// The shapes that travel over /api. One Data type per screen (its reference data) and the request that records a decision.
import type { ScreenDto } from "./wire";
import type { HomeData } from "@/screens/home/data";
import type { ReportData } from "@/screens/report/data";
import type { TestsData } from "@/screens/tests/data";
import type { DefectsData } from "@/screens/defects/data";
import type { HoursData } from "@/screens/hours/data";
import type { PapersData } from "@/screens/papers/data";
import type { AutomationMapData } from "@/screens/automation-map/data";
import type { FlowData } from "@/screens/flow/data";
import type { RolesData } from "@/screens/roles/data";
import type { CrewData } from "@/screens/crew/data";
import type { ChangesData } from "@/screens/changes/data";
import type { MaterialData } from "@/screens/material/data";
import type { InboxData } from "@/screens/inbox/data";
import type { HandoverData } from "@/screens/handover/data";
import type { SafetyData, SafetyState } from "@/screens/safety/data";
import type { ProgressData, ProgressState } from "@/screens/progress/data";
import type { Decision, DecisionsState, LogEntry } from "@/module-template/useDecisions";

/** A text the screen shows in the viewer's language: English, German and Serbian (Cyrillic). German documents and Serbian voice notes stay single strings. */
export interface Text { en: string; de: string; sr: string }

/** POST /api/<slug>/decisions: one decision (or undo) and, in `meta`, the changed decisions, the new audit entries and other changed keys. */
export interface DecisionRequest {
  id: string;
  action: string;
  note?: string;
  meta?: { decisions?: Record<string, unknown>; entries?: unknown[]; patch?: Record<string, unknown> };
}

/** The saved state of a standard decision screen (decisions + audit log). */
export type DecisionState = DecisionsState<Decision, LogEntry<unknown>>;

export type HomeDto = ScreenDto<HomeData>;
export type ReportDto = ScreenDto<ReportData, DecisionState>;
export type TestsDto = ScreenDto<TestsData, DecisionState>;
export type DefectsDto = ScreenDto<DefectsData, DecisionState>;
export type HoursDto = ScreenDto<HoursData, DecisionState>;
export type PapersDto = ScreenDto<PapersData, DecisionState>;
export type AutomationMapDto = ScreenDto<AutomationMapData>;
export type RolesDto = ScreenDto<RolesData>;
export type CrewDto = ScreenDto<CrewData, DecisionState>;
export type ChangesDto = ScreenDto<ChangesData, DecisionState>;
export type MaterialDto = ScreenDto<MaterialData, DecisionState>;
export type InboxDto = ScreenDto<InboxData, DecisionState>;
export type HandoverDto = ScreenDto<HandoverData, DecisionState>;
export type SafetyDto = ScreenDto<SafetyData, SafetyState>;
export type ProgressDto = ScreenDto<ProgressData, ProgressState>;
export type FlowDto = ScreenDto<FlowData>;
