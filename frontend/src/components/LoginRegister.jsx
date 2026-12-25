import { PendingLabel } from './common/LoadingIndicator';
import { ActionButton } from './DockGlass';
import { useState } from 'react';
import * as api from '../utils/api';
import { translate as tr } from '../i18n';

export default function LoginRegister({ onLoginSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password.trim()) {
      setError('用户名和密码不能为空');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const data = await api.request(endpoint, {
        method: 'POST',
        data: { username, password }
      });

      // Save token
      localStorage.setItem('beetle_token', data.token);
      localStorage.setItem('beetle_username', data.username);

      onLoginSuccess(data.username);
    } catch (err) {
      setError(err.message || '操作失败，请检查用户名和密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-form-wrap">
      <div className="card login-card">
        <h2 className="login-card-title">
          {tr(isLogin ? '欢迎回来' : '注册新账号')}
        </h2>

        {error && (
          <div role="alert" className="login-error">
            {tr(error)}
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <input
            type="text"
            aria-label={tr("👤 你的账号 (用户名)")}
            autoComplete="username"
            className="input login-input"
            placeholder={tr('👤 你的账号 (用户名)')}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
          />
          <input
            type="password"
            aria-label={tr("🔑 你的密码")}
            autoComplete={isLogin ? "current-password" : "new-password"}
            className="input login-input"
            placeholder={tr('🔑 你的密码')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
          <ActionButton
            type="submit"
            className="btn btn-primary login-submit"
            disabled={loading}
          >
            <PendingLabel pending={loading} label={tr("处理中...")}>{tr(isLogin ? '登 录' : '注 册')}</PendingLabel>
          </ActionButton>
        </form>

        <div className="login-switch-row">
          <span>{tr(isLogin ? '还没有账号？' : '已有账号？')}</span>
          <button
            type="button"
            className="login-switch-btn"
            onClick={() => { setIsLogin(!isLogin); setError(''); }}
          >
            {tr(isLogin ? '立即注册' : '返回登录')}
          </button>
        </div>

        {!isLogin && (
          <div className="login-migration-note">
            {tr('💡 提示：注册的第一个账号将自动认领所有现存未绑定主人的老数据，实现无缝迁移。')}
          </div>
        )}
      </div>
    </div>
  );
}
