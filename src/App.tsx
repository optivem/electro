import { Route, Routes } from 'react-router-dom';
import Layout from './Layout';
import Home from './pages/Home';
import Placeholder from './pages/Placeholder';
import NotFound from './pages/NotFound';
import { routes } from './routes';
import type { Theme } from './prefs';

export default function App({ initialTheme }: { initialTheme: Theme }) {
  return (
    <Routes>
      <Route element={<Layout initialTheme={initialTheme} />}>
        <Route index element={<Home />} />
        {routes
          .filter((r) => r.path !== '/')
          .map((r) => (
            <Route key={r.key} path={r.path.slice(1)} element={<Placeholder pageKey={r.key} />} />
          ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
