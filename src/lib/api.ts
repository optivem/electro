// Typed client for the demo API. Screens call /api/<slug>; in the demo the requests are answered in the browser by
// Mock Service Worker (src/mocks/), later by a real backend behind the same paths.
import type {
  AutomationMapDto, ChangesDto, CrewDto, DecisionRequest, DefectsDto, FlowDto, HomeDto, HandoverDto, HoursDto, InboxDto, MaterialDto, PapersDto, ProgressDto, ReportDto, RolesDto, SafetyDto, TestsDto,
} from "./contracts";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `${method} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/**
 * A decision screen's endpoints: GET /api/<slug> (data + saved state) and POST /api/<slug>/decisions (records a decision or
 * undo with its audit entry and returns the new state). `save` is the POST, the name the decision hooks take as `persist.save`.
 */
const stateful = <Dto extends { state: unknown }>(slug: string) => ({
  get: () => request<Dto>("GET", `/api/${slug}`),
  save: async (d: DecisionRequest) => {
    const state = await request<NonNullable<Dto["state"]>>("POST", `/api/${slug}/decisions`, d);
    window.dispatchEvent(new CustomEvent(DECISION_SAVED_EVENT, { detail: slug }));
    return state;
  },
});
const readOnly = <Dto>(slug: string) => ({ get: () => request<Dto>("GET", `/api/${slug}`) });

/** One entry per screen. Add the next screen's endpoints here and its slice in src/mocks/seed.ts. */
export const api = {
  home: readOnly<HomeDto>("home"),
  report: stateful<ReportDto>("report"),
  tests: stateful<TestsDto>("tests"),
  defects: stateful<DefectsDto>("defects"),
  hours: stateful<HoursDto>("hours"),
  papers: stateful<PapersDto>("papers"),
  crew: stateful<CrewDto>("crew"),
  changes: stateful<ChangesDto>("changes"),
  material: stateful<MaterialDto>("material"),
  inbox: stateful<InboxDto>("inbox"),
  handover: stateful<HandoverDto>("handover"),
  safety: stateful<SafetyDto>("safety"),
  progress: stateful<ProgressDto>("progress"),
  automationMap: readOnly<AutomationMapDto>("automation-map"),
  roles: readOnly<RolesDto>("roles"),
  flow: readOnly<FlowDto>("flow"),
  demo: {
    reset: () => request<{ ok: true }>("POST", "/api/demo/reset"),
  },
};

/** Fired after a decision was saved (detail: the screen slug); the needs-attention counts listen and reload. */
export const DECISION_SAVED_EVENT = "electro-demo:decision-saved";

/** Fired after the demo data was reset; data hooks (useApi) listen and reload. */
export const DEMO_RESET_EVENT = "electro-demo:reset";

export async function resetDemoData(): Promise<void> {
  await api.demo.reset();
  window.dispatchEvent(new Event(DEMO_RESET_EVENT));
}
