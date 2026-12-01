// Pure rules of the home screen.
import { AREAS, MODULES, type Area, type ModuleEntry } from "@/registry/modules";

/** The registry's modules grouped by area, in registry order, keeping only the ones that have a screen. */
export const modulesByArea = (screens: readonly string[]): { area: Area; modules: ModuleEntry[] }[] =>
  AREAS.map((area) => ({ area, modules: MODULES.filter((m) => m.area === area && screens.includes(m.slug)) }));
