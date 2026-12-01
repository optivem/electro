import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Menu, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { applyTheme, saveTheme, type Theme } from "@/lib/prefs";
import { RoleProvider } from "@/lib/useRole";
import { Nav } from "./Nav";
import { Toggles } from "./Toggles";
import { RolePicker } from "./RolePicker";

function Brand() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="brand">
      <span className="brand-mark" aria-hidden="true" />
      <span className="brand-name brand-full">{t("company")}</span>
      <span className="brand-name brand-short" aria-hidden="true">{t("companyShort")}</span>
    </Link>
  );
}

/**
 * App shell: top bar + menu drawer on phones; from 900px a left sidebar with the navigation and a slim bar at the top right of the
 * content with the role picker and the language / theme switch. The role is shared through RoleProvider.
 */
export function Shell({ initialTheme }: { initialTheme: Theme }) {
  const { t } = useTranslation();
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  const setTheme = (next: Theme) => {
    saveTheme(next);
    applyTheme(next);
    setThemeState(next);
  };

  useEffect(() => setOpen(false), [pathname]);

  return (
    <RoleProvider>
    <div className="shell">
      <header className="topbar">
        <Dialog open={open} onOpenChange={setOpen}>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("shell.menu")}
            aria-expanded={open}
            onClick={() => setOpen(true)}
            data-testid="menu-button"
          >
            <Menu aria-hidden="true" />
          </button>
          <DialogContent className="drawer" overlayClassName="drawer-backdrop" aria-describedby={undefined}>
            <div className="drawer-head">
              <DialogTitle className="brand-name">{t("company")}</DialogTitle>
              <DialogClose className="icon-btn" aria-label={t("shell.closeMenu")}><X aria-hidden="true" /></DialogClose>
            </div>
            <Nav onNavigate={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
        <Brand />
        <RolePicker variant="compact" />
        <Toggles theme={theme} setTheme={setTheme} />
      </header>

      <aside className="sidebar">
        <div className="sidebar-brand"><Brand /></div>
        <Nav />
      </aside>

      <div className="content">
        <div className="deskbar" data-testid="deskbar">
          <RolePicker variant="full" />
          <Toggles theme={theme} setTheme={setTheme} />
        </div>
        <Suspense fallback={null}><Outlet /></Suspense>
      </div>
    </div>
    </RoleProvider>
  );
}
