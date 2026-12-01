import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { initI18n } from './i18n';
import { applyLang, applyTheme, initialPrefs } from './prefs';
import App from './App';
import './styles.css';

const prefs = initialPrefs();
applyTheme(prefs.theme);
applyLang(prefs.lang);

initI18n(prefs.lang).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App initialTheme={prefs.theme} />
      </BrowserRouter>
    </StrictMode>,
  );
});
