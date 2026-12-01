import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { groups, routes } from '../routes';
import { usePageTitle } from './usePageTitle';

export default function Home() {
  const { t } = useTranslation();
  usePageTitle(t('pages.home'));
  return (
    <section className="page">
      <div className="eyebrow">{t('tagline')}</div>
      <h1>{t('pages.home')}</h1>
      <p className="lead">{t('homeIntro')}</p>
      {groups.map((g) => (
        <div key={g} className="tile-group">
          <h2>{t(`groups.${g}`)}</h2>
          <div className="tiles">
            {routes
              .filter((r) => r.group === g)
              .map((r) => (
                <Link key={r.key} to={r.path} className="tile">
                  {t(`pages.${r.key}`)}
                </Link>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
}
