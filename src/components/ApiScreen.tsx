import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useApi } from "@/lib/useApi";

/** Short message shown instead of a blank page when an API call failed. */
export function ApiError() {
  const { t } = useTranslation();
  return <main><p className="guard" role="alert">{t("shell.apiError")}</p></main>;
}

/**
 * Loads a screen's data from the API, shows nothing while loading and an error message when the call fails.
 * The children are remounted after the demo data was reset, so local state restarts from the seed.
 */
export function ApiScreen<T>({ load, children }: { load: () => Promise<T>; children: (data: T) => ReactNode }) {
  const { data, error, rev } = useApi(load);
  if (error) return <ApiError />;
  if (data === null) return null;
  return <Fragment key={rev}>{children(data)}</Fragment>;
}
