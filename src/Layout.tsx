import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { groups, routes } from './routes';
import { applyLang, applyTheme, saveLang, saveTheme, type Lang, type Theme } from './prefs';

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <nav className="nav" aria-label={t('menu')}>
      <NavLink to="/" end className="nav-link" onClick={onNavigate}>
        {t('pages.home')}
      </NavLink>
      {groups.map((g) => (
        <div key={g} className="nav-group">
          <div className="nav-group-title">{t(`groups.${g}`)}</div>
          {routes
            .filter((r) => r.group === g)
            .map((r) => (
              <NavLink key={r.key} to={r.path} className="nav-link" onClick={onNavigate}>
                {t(`pages.${r.key}`)}
              </NavLink>
            ))}
        </div>
      ))}
    </nav>
  );
}

function Toggles({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language === 'de' ? 'de' : 'sr') as Lang;
  const changeLang = (l: Lang) => {
    saveLang(l);
    applyLang(l);
    void i18n.changeLanguage(l);
  };
  return (
    <div className="toggles">
      <div className="segmented" role="group" aria-label={t('language')}>
        <button type="button" aria-pressed={lang === 'sr'} onClick={() => changeLang('sr')} data-testid="lang-sr">
          СР
        </button>
        <button type="button" aria-pressed={lang === 'de'} onClick={() => changeLang('de')} data-testid="lang-de">
          DE
        </button>
      </div>
      <button
        type="button"
        className="icon-btn"
        data-testid="theme-toggle"
        aria-label={`${t('theme.label')}: ${theme === 'dark' ? t('theme.dark') : t('theme.light')}`}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? '☾' : '☀'}
      </button>
    </div>
  );
}

export default function Layout({ initialTheme }: { initialTheme: Theme }) {
  const { t } = useTranslation();
  const [theme, setThemeState] = useState<Theme>(initialTheme);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const setTheme = (next: Theme) => {
    saveTheme(next);
    applyTheme(next);
    setThemeState(next);
  };

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="shell">
      <header className="topbar">
        <button
          type="button"
          className="icon-btn menu-btn"
          aria-label={t('menu')}
          aria-expanded={open}
          aria-controls="drawer"
          onClick={() => setOpen(true)}
          data-testid="menu-button"
        >
          ☰
        </button>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">{t('company')}</span>
        </div>
        <Toggles theme={theme} setTheme={setTheme} />
      </header>

      <aside className="sidebar">
        <div className="brand sidebar-brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">{t('company')}</span>
        </div>
        <Nav />
        <div className="sidebar-footer">
          <Toggles theme={theme} setTheme={setTheme} />
        </div>
      </aside>

      {open && (
        <div className="drawer-backdrop" onClick={() => setOpen(false)}>
          <div
            id="drawer"
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('menu')}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <span className="brand-name">{t('company')}</span>
              <button type="button" className="icon-btn" aria-label={t('closeMenu')} onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
            <Nav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
