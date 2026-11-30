import { useState } from 'react';
import { authenticate, normalizeHost } from '../jellyfin';
import BrandMark from './BrandMark';

export default function LoginScreen({ onLogin }) {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('jf_last_host') || 'null') || {};
  } catch {
    localStorage.removeItem('jf_last_host');
  }
  const [host, setHost] = useState(saved.host || '');
  const [username, setUsername] = useState(saved.username || '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await authenticate(host, username, password);
      localStorage.setItem('jf_last_host', JSON.stringify({ host, username }));
      onLogin({
        host: normalizeHost(host),
        token: result.AccessToken,
        userId: result.User.Id,
        userName: result.User.Name,
        policy: result.User.Policy || null,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-glow" />
      <form className="login-card" onSubmit={submit}>
        <div className="login-kicker">
          <span className="brand-mark">
            <BrandMark size={20} />
          </span>
          <span>MONOFORM / JELLYFIN AUDIO</span>
        </div>
        <h1>
          Your library,
          <br />
          in its element.
        </h1>
        <p className="login-subtitle">
          A quieter way to listen to your Jellyfin collection.
        </p>

        <label className="login-field">
          <span>SERVER ADDRESS</span>
          <input
            type="text"
            placeholder="192.168.1.100:8096"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            autoFocus
            required
          />
        </label>
        <label className="login-field">
          <span>USERNAME</span>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </label>
        <label className="login-field">
          <span>PASSWORD</span>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <div className="login-error">{error}</div>}

        <button type="submit" disabled={loading}>
          {loading ? 'Connecting…' : 'Connect'}
        </button>
      </form>
    </div>
  );
}
