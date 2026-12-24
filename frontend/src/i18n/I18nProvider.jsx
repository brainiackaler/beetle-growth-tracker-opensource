import { useCallback, useEffect, useMemo, useState } from 'react';
import { I18nContext } from './context';
import {
  getDeviceLanguage,
  getInitialMode,
  LANGUAGE_MODES,
  LANGUAGE_STORAGE_KEY,
  normalizeLanguage,
  setActiveLanguage,
  translate
} from './runtime';

export default function I18nProvider({ children }) {
  const [mode, setModeState] = useState(getInitialMode);
  const [deviceLanguage, setDeviceLanguage] = useState(getDeviceLanguage);
  const language = mode === 'system' ? normalizeLanguage(deviceLanguage) : normalizeLanguage(mode);

  useEffect(() => {
    const handleLanguageChange = () => {
      const nextDeviceLanguage = getDeviceLanguage();
      if (mode === 'system') {
        setActiveLanguage(nextDeviceLanguage);
      }
      setDeviceLanguage(nextDeviceLanguage);
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, [mode]);

  useEffect(() => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, mode);
    document.documentElement.lang = language;
    document.title = translate('甲虫手记 · 饲育、繁殖与成长记录');
    document.querySelector('meta[name="description"]')?.setAttribute(
      'content',
      translate('可自托管的甲虫饲养数据记录工具，支持记录体重、体长、温度和湿度，生成可视化成长图表并保存多张照片。数据默认存储在自主管理的数据库中。')
    );
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute(
      'content',
      translate('甲虫手记')
    );
  }, [language, mode]);

  const setMode = useCallback(nextMode => {
    if (LANGUAGE_MODES.includes(nextMode)) {
      setActiveLanguage(nextMode === 'system' ? getDeviceLanguage() : nextMode);
      setModeState(nextMode);
    }
  }, []);

  const value = useMemo(() => ({
    mode,
    language,
    deviceLanguage: normalizeLanguage(deviceLanguage),
    setMode,
    t: translate
  }), [deviceLanguage, language, mode, setMode]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
