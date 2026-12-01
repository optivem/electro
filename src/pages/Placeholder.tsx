import { useTranslation } from 'react-i18next';
import { routes } from '../routes';
import { usePageTitle } from './usePageTitle';

export default function Placeholder({ pageKey }: { pageKey: string }) {
  const { t } = useTranslation();
  const title = t(`pages.${pageKey}`);
  const group = routes.find((r) => r.key === pageKey)?.group;
  usePageTitle(title);
  return (
    <section className="page">
      {group && <div className="eyebrow">{t(`groups.${group}`)}</div>}
      <h1>{title}</h1>
      <div className="card">
        <p>{t('placeholder')}</p>
      </div>
    </section>
  );
}
