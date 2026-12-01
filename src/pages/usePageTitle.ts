import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export function usePageTitle(title: string) {
  const { t } = useTranslation();
  const company = t('company');
  useEffect(() => {
    document.title = `${title} · ${company}`;
  }, [title, company]);
}
