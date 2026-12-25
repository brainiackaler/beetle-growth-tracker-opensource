import { useEffect, useRef } from 'react';
import DockGlass, { ToolGlass } from './DockGlass';
import LanguageSwitcher from './LanguageSwitcher';
import { translate as tr } from '../i18n';

const destinations = [
  { id: 'home', label: '饲养看板', path: 'M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z' },
  { id: 'breeding', label: '繁殖', path: 'M12 20 5.2 13.2a4.4 4.4 0 0 1 6.2-6.2l.6.6.6-.6a4.4 4.4 0 0 1 6.2 6.2z' },
  { id: 'reminders', label: '提醒', path: 'M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3zm4 10h4' },
  { id: 'costs', label: '财务', path: 'M4 7h14a2 2 0 0 1 2 2v10H4zM4 7V5h12m4 7h-5v4h5m-3-2h.1' },
];

function ShellIcon({ path }) {
  return <svg className="shell-icon" width="24" height="24" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={path} />
  </svg>;
}

export default function AppNavigation({
  logo, scrollBackdrop, activeView, username, backendStatus, showApiConfig, onGoHome, onNavigate,
  onOpenSearch, onToggleApiConfig, onLogout,
}) {
  const settings = useRef(null);
  const settingsTrigger = useRef(null);

  useEffect(() => {
    const closeOutside = event => {
      const menu = settings.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    };
    const closeOnEscape = event => {
      if (event.key !== 'Escape' || !settings.current?.open) return;
      settings.current.open = false;
      settingsTrigger.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const runSettingAction = (action) => {
    settings.current.open = false;
    settingsTrigger.current?.focus();
    action();
  };

  return (
    <>
      <header className="app-header" data-glass-overlay="">
        <h1 className="shell-brand-heading">
          <span className="brand shell-brand">
            <img src={logo} alt="" width="38" height="38" crossOrigin="anonymous" />
            <span className="brand-title">{tr('甲虫手记')}</span>
          </span>
        </h1>
        <span className="shell-header-scale" aria-hidden="true" />
        <div className="shell-header-tools">
          <button type="button" className="shell-icon-button" data-glass-host="" data-glass-isolate="" aria-haspopup="dialog" onClick={event => {
              event.currentTarget.focus({ preventScroll: true });
              onOpenSearch();
            }} aria-label={tr('搜索')} title={tr('搜索')}>
            <ToolGlass />
            <ShellIcon path="M15.5 15.5 20 20m-2.5-9a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z" />
          </button>
          <details className="shell-settings" ref={settings}>
            <summary className="shell-icon-button" data-glass-host="" data-glass-isolate="" ref={settingsTrigger} aria-label={tr('设置与账号')} title={tr('设置与账号')}>
              <ToolGlass />
              <ShellIcon path="M5 7h14M5 12h14M5 17h14M9 5v4m6 1v4m-6 1v4" />
            </summary>
            <div className="shell-settings-panel">
              {username && <span className="shell-account">{username}</span>}
              <LanguageSwitcher />
              <button type="button" className="status-indicator" onClick={() => runSettingAction(onToggleApiConfig)}
                aria-expanded={showApiConfig} aria-controls={showApiConfig ? 'api-configuration' : undefined}>
                <span className={`status-dot ${backendStatus}`} aria-hidden="true" />
                <span>{tr(backendStatus === 'connected' ? '已连接' : '连接失败')}
                <small>{tr(showApiConfig ? '隐藏端点配置' : '修改端点配置')}</small>
              </span>
              </button>
              <button type="button" className="shell-setting-action" onClick={() => runSettingAction(onLogout)}>{tr('退出')}</button>
            </div>
          </details>
        </div>
      </header>
      <nav className="app-navigation" data-glass-host="" data-glass-isolate="" data-liquid-track="dock" aria-label={tr('主导航')}>
        <DockGlass value={activeView} scrollBackdrop={scrollBackdrop} />
        {destinations.map(({ id, label, path }) => (
          <button type="button" className="shell-nav-button" key={id} data-view={id} data-liquid-item="" title={tr(label)}
            aria-current={activeView === id ? 'page' : undefined} onClick={id === 'home' ? onGoHome : () => onNavigate(id)}>
            <ShellIcon path={path} />
            <span className="shell-nav-label">{tr(label)}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
