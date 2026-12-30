import { useEffect, type ReactNode } from 'react';
import { LanguageProvider, useTranslation, type Language } from '../infrastructure/i18n';
import { useSettings } from './SettingsProvider';

/** La lingua del dispositivo tra quelle dell'app; se non c'è, l'inglese. */
export function deviceLanguage(locale: string = Intl.DateTimeFormat().resolvedOptions().locale): Language {
  const code = locale.slice(0, 2).toLowerCase();
  return code === 'it' || code === 'fr' ? code : 'en';
}

/** Porta nel provider la lingua salvata nelle impostazioni (o quella del dispositivo), quando arriva e quando cambia. */
function SavedLanguage() {
  const { setLang } = useTranslation();
  const saved = useSettings().settings.language;
  useEffect(() => {
    setLang(saved ?? deviceLanguage());
  }, [saved, setLang]);
  return null;
}

export function AppLanguage({ children }: { children: ReactNode }) {
  return (
    <LanguageProvider initial={deviceLanguage()}>
      <SavedLanguage />
      {children}
    </LanguageProvider>
  );
}
