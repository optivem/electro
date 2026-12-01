import type { ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { MODULES } from "@/registry/modules";
import { HelpPage } from "./HelpPage";

/**
 * The routes of one module: the screen at the index, the generic help page at `help`
 * (when the registry says the module has one) and any extra pages, e.g. `{ print: <Print /> }`.
 */
export function moduleRoutes(slug: string, index: ReactNode, extra: Record<string, ReactNode> = {}) {
  const help = MODULES.find((m) => m.slug === slug)?.help ?? false;
  return (
    <Routes>
      <Route index element={index} />
      {help && <Route path="help" element={<HelpPage slug={slug} />} />}
      {Object.entries(extra).map(([path, element]) => <Route key={path} path={path} element={element} />)}
    </Routes>
  );
}
