import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePageTitle } from './usePageTitle';

export default function NotFound() {
  const { t } = useTranslation();
  usePageTitle(t('notFound'));
  return (
    <section className="page">
      <h1>{t('notFound')}</h1>
      <Link to="/" className="button">
        {t('backHome')}
      </Link>
    </section>
  );
}
