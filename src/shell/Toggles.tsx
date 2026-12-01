import { useTranslation } from "react-i18next";
import { setLang, langOf } from "@/i18n";
import type { Theme } from "@/lib/prefs";

/** Language (SR / DE) and light/dark switch, in the top bar and the sidebar footer. Both choices are saved. */
export function Toggles({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  return (
    <div className="toggles">
      <div className="segmented" role="group" aria-label={t("shell.language")}>
        <button type="button" aria-pressed={lang === "sr"} onClick={() => setLang("sr")} data-testid="lang-sr">SR</button>
        <button type="button" aria-pressed={lang === "de"} onClick={() => setLang("de")} data-testid="lang-de">DE</button>
      </div>
      <button
        type="button"
        className="icon-btn"
        data-testid="theme-toggle"
        aria-label={`${t("shell.theme")}: ${theme === "dark" ? t("shell.dark") : t("shell.light")}`}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? "☾" : "☀"}
      </button>
    </div>
  );
}
