import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon';
import {
  createServerUser,
  deleteServerUser,
  getCurrentUser,
  getServerConfiguration,
  getServerInfo,
  getServerUsers,
  refreshServerLibrary,
  restartServer,
  updateServerConfiguration,
} from '../jellyfin';

const ACCENTS = [
  { name: 'Graphite', value: '#282824' },
  { name: 'Cobalt', value: '#2458c6' },
  { name: 'Vermilion', value: '#c3472b' },
  { name: 'Moss', value: '#4f6b42' },
  { name: 'Violet', value: '#7355a6' },
  { name: 'Ochre', value: '#a06a20' },
];

const SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'playback', label: 'Playback', icon: 'headphones' },
  { id: 'server', label: 'Server', icon: 'server' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'shortcuts', label: 'Controls', icon: 'command' },
];

function SettingRow({ label, description, children, className = '' }) {
  return (
    <div className={`advanced-setting-row ${className}`}>
      <div className="advanced-setting-copy">
        <div className="advanced-setting-label">{label}</div>
        {description && (
          <div className="advanced-setting-description">{description}</div>
        )}
      </div>
      <div className="advanced-setting-control">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`settings-toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export default function SettingsPage({
  session,
  appearanceMode,
  onAppearanceModeChange,
  accentColor,
  onAccentColorChange,
  audioBitRate,
  onAudioBitRateChange,
  crossfadeSeconds,
  onCrossfadeChange,
  gaplessPlayback,
  onGaplessChange,
  playbackRate,
  onPlaybackRateChange,
  minimizeToTray,
  onMinimizeToTrayChange,
  onReloadLibrary,
  libraryLoading,
  onToast,
}) {
  const [activeSection, setActiveSection] = useState('appearance');
  const [serverInfo, setServerInfo] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [serverLoading, setServerLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [action, setAction] = useState('');
  const [serverName, setServerName] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [serverError, setServerError] = useState('');
  const [userError, setUserError] = useState('');
  const [cacheBytes, setCacheBytes] = useState(0);
  const [cacheAction, setCacheAction] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const cacheInfoPromise = window.api?.cache?.getInfo?.();
    if (!cacheInfoPromise) return undefined;
    cacheInfoPromise
      .then((info) => {
        if (!cancelled) setCacheBytes(Number(info?.bytes) || 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function formatCacheSize(bytes) {
    if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
    if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${bytes} B`;
  }

  async function clearLocalCache() {
    setCacheAction(true);
    try {
      const info = await window.api?.cache?.clear?.();
      setCacheBytes(Number(info?.bytes) || 0);
      onToast('Local media cache cleared');
    } catch (error) {
      onToast(error.message || 'Could not clear the local cache');
    } finally {
      setCacheAction(false);
    }
  }

  const isAdmin = Boolean(currentUser?.Policy?.IsAdministrator);
  const displayServerName = useMemo(
    () => serverInfo?.ServerName || session.host,
    [serverInfo, session.host],
  );

  useEffect(() => {
    let cancelled = false;
    setServerLoading(true);
    Promise.all([
      getServerInfo(session.host, session.token).catch(() => null),
      getCurrentUser(session.host, session.token, session.userId).catch(
        () => null,
      ),
    ])
      .then(([info, user]) => {
        if (cancelled) return;
        setServerInfo(info);
        setCurrentUser(
          user || (session.policy ? { Policy: session.policy } : null),
        );
        setServerName(info?.ServerName || '');
      })
      .finally(() => {
        if (!cancelled) setServerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setUsersLoading(true);
    getServerUsers(session.host, session.token)
      .then((items) => {
        if (!cancelled) setUsers(Array.isArray(items) ? items : []);
      })
      .catch((error) => {
        if (!cancelled) setUserError(error.message || 'Could not load users.');
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, session]);

  async function loadUsers() {
    setUsersLoading(true);
    setUserError('');
    try {
      const items = await getServerUsers(session.host, session.token);
      setUsers(Array.isArray(items) ? items : []);
    } catch (error) {
      setUserError(error.message || 'Could not load users.');
    } finally {
      setUsersLoading(false);
    }
  }

  async function saveServerName(event) {
    event.preventDefault();
    const nextName = serverName.trim();
    if (!nextName || nextName === displayServerName) return;
    setAction('rename');
    setServerError('');
    try {
      const configuration = await getServerConfiguration(
        session.host,
        session.token,
      );
      await updateServerConfiguration(session.host, session.token, {
        ...configuration,
        ServerName: nextName,
      });
      setServerInfo((info) => ({ ...info, ServerName: nextName }));
      onToast('Server name updated');
    } catch (error) {
      setServerError(error.message || 'Could not update the server name.');
    } finally {
      setAction('');
    }
  }

  async function scanLibrary() {
    setAction('scan');
    setServerError('');
    try {
      await refreshServerLibrary(session.host, session.token);
      onReloadLibrary();
      onToast('Library scan started');
    } catch (error) {
      setServerError(error.message || 'Could not start a library scan.');
    } finally {
      setAction('');
    }
  }

  async function confirmRestart() {
    setConfirm(null);
    setAction('restart');
    setServerError('');
    try {
      await restartServer(session.host, session.token);
      onToast('Server is restarting. Reconnect in a moment.');
    } catch (error) {
      setServerError(error.message || 'Could not restart the server.');
    } finally {
      setAction('');
    }
  }

  async function addUser(event) {
    event.preventDefault();
    if (!newUserName.trim() || !newUserPassword) return;
    setAction('create-user');
    setUserError('');
    try {
      await createServerUser(
        session.host,
        session.token,
        newUserName.trim(),
        newUserPassword,
      );
      setNewUserName('');
      setNewUserPassword('');
      await loadUsers();
      onToast('Jellyfin user created');
    } catch (error) {
      setUserError(error.message || 'Could not create this user.');
    } finally {
      setAction('');
    }
  }

  async function removeUser(user) {
    setConfirm(null);
    setAction(`delete-${user.Id}`);
    setUserError('');
    try {
      await deleteServerUser(session.host, session.token, user.Id);
      setUsers((items) => items.filter((item) => item.Id !== user.Id));
      onToast(`${user.Name} removed from Jellyfin`);
    } catch (error) {
      setUserError(error.message || 'Could not delete this user.');
    } finally {
      setAction('');
    }
  }

  function goToSection(id) {
    setActiveSection(id);
    document.getElementById(`settings-${id}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  return (
    <div className="settings-view advanced-settings-view">
      <header className="settings-page-heading">
        <div>
          <p className="eyebrow">MONOFORM / CONTROL ROOM</p>
          <h1 className="page-title">Settings</h1>
        </div>
        <div className="settings-connection-status">
          <span className="connection-dot" />
          {serverLoading ? 'Checking server' : displayServerName}
        </div>
      </header>

      <div className="advanced-settings-layout">
        <nav className="settings-section-nav" aria-label="Settings sections">
          {SECTIONS.map((section, index) => (
            <button
              type="button"
              key={section.id}
              className={activeSection === section.id ? 'is-active' : ''}
              onClick={() => goToSection(section.id)}
            >
              <span className="settings-nav-index">0{index + 1}</span>
              <Icon name={section.icon} size={15} />
              <span>{section.label}</span>
            </button>
          ))}
          <div className="settings-account-stamp">
            <Icon name={isAdmin ? 'shield' : 'user'} size={14} />
            <span>{session.userName}</span>
            <small>{isAdmin ? 'SERVER ADMIN' : 'CONNECTED USER'}</small>
          </div>
        </nav>

        <div className="advanced-settings-sections">
          <section
            className="advanced-settings-section"
            id="settings-appearance"
          >
            <div className="settings-section-heading">
              <span className="settings-section-mark">01</span>
              <div>
                <p className="eyebrow">PERSONALIZE THE SURFACE</p>
                <h2>Appearance</h2>
              </div>
            </div>
            <div className="advanced-settings-card">
              <SettingRow
                label="Color mode"
                description="Choose a permanent mode or follow the operating system."
              >
                <div className="settings-segmented-control">
                  {[
                    ['light', 'sun', 'Light'],
                    ['dark', 'moon', 'Dark'],
                    ['system', 'monitor', 'System'],
                  ].map(([value, icon, label]) => (
                    <button
                      type="button"
                      key={value}
                      className={appearanceMode === value ? 'is-selected' : ''}
                      onClick={() => onAppearanceModeChange(value)}
                    >
                      <Icon name={icon} size={14} /> {label}
                    </button>
                  ))}
                </div>
              </SettingRow>
              <SettingRow
                label="Interface color"
                description="Used for active states, focus marks, and player accents."
              >
                <div className="settings-color-options">
                  {ACCENTS.map((accent) => (
                    <button
                      type="button"
                      key={accent.value}
                      className={`settings-color-swatch ${accentColor === accent.value ? 'is-selected' : ''}`}
                      style={{ '--swatch-color': accent.value }}
                      title={accent.name}
                      aria-label={`${accent.name} interface color`}
                      onClick={() => onAccentColorChange(accent.value)}
                    >
                      {accentColor === accent.value && (
                        <Icon name="check" size={14} />
                      )}
                    </button>
                  ))}
                  <label
                    className="settings-custom-color"
                    title="Choose a custom color"
                  >
                    <Icon name="plus" size={14} />
                    <input
                      type="color"
                      value={accentColor}
                      aria-label="Custom interface color"
                      onChange={(event) =>
                        onAccentColorChange(event.target.value)
                      }
                    />
                  </label>
                </div>
              </SettingRow>
              <SettingRow
                label="Minimize to tray"
                description="Minimize hides Monoform to the notification area while playback continues. The close button still exits the app."
              >
                <Toggle
                  checked={minimizeToTray}
                  onChange={onMinimizeToTrayChange}
                  label="Minimize to tray"
                />
              </SettingRow>
              <SettingRow
                label="Local media cache"
                description="Songs and artwork are saved as they play or appear. Library requests still refresh from Jellyfin, so newly added music shows after a refresh."
              >
                <div className="settings-cache-control">
                  <span>{formatCacheSize(cacheBytes)}</span>
                  <button
                    type="button"
                    className="settings-cache-clear"
                    onClick={clearLocalCache}
                    disabled={cacheAction || cacheBytes === 0}
                  >
                    <Icon name="trash-2" size={13} />
                    {cacheAction ? 'Clearing' : 'Clear cache'}
                  </button>
                </div>
              </SettingRow>
              <div className="settings-preview-strip">
                <span>PREVIEW</span>
                <div className="settings-preview-cells">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <strong>Monoform / your sound, your surface</strong>
              </div>
            </div>
          </section>

          <section className="advanced-settings-section" id="settings-playback">
            <div className="settings-section-heading">
              <span className="settings-section-mark">02</span>
              <div>
                <p className="eyebrow">TUNE THE LISTENING EXPERIENCE</p>
                <h2>Playback</h2>
              </div>
            </div>
            <div className="advanced-settings-card">
              <SettingRow
                label="Streaming quality"
                description="Higher bitrates use more bandwidth. New quality is used on the next track."
              >
                <select
                  className="settings-select"
                  value={audioBitRate}
                  onChange={(event) =>
                    onAudioBitRateChange(Number(event.target.value))
                  }
                >
                  <option value={96000}>96 kbps</option>
                  <option value={192000}>192 kbps</option>
                  <option value={320000}>320 kbps</option>
                </select>
              </SettingRow>
              <SettingRow
                label="Crossfade"
                description="Blend the next track in before the current one ends."
              >
                <div className="settings-range-control">
                  <input
                    type="range"
                    min="0"
                    max="12"
                    step="1"
                    value={crossfadeSeconds}
                    onChange={(event) =>
                      onCrossfadeChange(Number(event.target.value))
                    }
                    aria-label="Crossfade duration"
                  />
                  <output>
                    {crossfadeSeconds ? `${crossfadeSeconds}s` : 'Off'}
                  </output>
                </div>
              </SettingRow>
              <SettingRow
                label="Gapless playback"
                description="Preload the next track to reduce the pause between songs."
              >
                <Toggle
                  checked={gaplessPlayback}
                  onChange={onGaplessChange}
                  label="Gapless playback"
                />
              </SettingRow>
              <SettingRow
                label="Playback speed"
                description="Applies to the current track and future tracks."
              >
                <select
                  className="settings-select"
                  value={playbackRate}
                  onChange={(event) =>
                    onPlaybackRateChange(Number(event.target.value))
                  }
                >
                  {[0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((rate) => (
                    <option value={rate} key={rate}>
                      {rate}×
                    </option>
                  ))}
                </select>
              </SettingRow>
              <div className="settings-note">
                <Icon name="info" size={14} />
                Playback changes are saved on this device. Crossfade and gapless
                need the next track to be preloaded.
              </div>
            </div>
          </section>

          <section className="advanced-settings-section" id="settings-server">
            <div className="settings-section-heading">
              <span className="settings-section-mark">03</span>
              <div>
                <p className="eyebrow">JELLYFIN CONNECTION</p>
                <h2>Server</h2>
              </div>
            </div>
            <div className="advanced-settings-card">
              <div className="server-identity-panel">
                <div className="server-identity-mark">
                  <Icon name="server" size={22} />
                </div>
                <div>
                  <span className="settings-mono-label">CONNECTED SERVER</span>
                  <strong>{displayServerName}</strong>
                  <small>
                    {session.host}
                    {serverInfo?.Version
                      ? ` · Jellyfin ${serverInfo.Version}`
                      : ''}
                  </small>
                </div>
                <span className="server-live-tag">
                  <span /> ONLINE
                </span>
              </div>
              {isAdmin ? (
                <>
                  <form
                    className="settings-server-name-form"
                    onSubmit={saveServerName}
                  >
                    <label htmlFor="server-name-input">
                      Server display name
                    </label>
                    <div>
                      <input
                        id="server-name-input"
                        value={serverName}
                        onChange={(event) => setServerName(event.target.value)}
                        maxLength={80}
                        placeholder="Jellyfin server name"
                      />
                      <button
                        className="settings-primary-button"
                        type="submit"
                        disabled={
                          action === 'rename' ||
                          !serverName.trim() ||
                          serverName.trim() === displayServerName
                        }
                      >
                        {action === 'rename' ? 'Saving' : 'Save name'}
                      </button>
                    </div>
                    <small>
                      Changing this updates the server-wide name for every
                      connected client.
                    </small>
                  </form>
                  <div className="settings-server-actions">
                    <button
                      className="settings-action-tile"
                      type="button"
                      onClick={scanLibrary}
                      disabled={action === 'scan' || libraryLoading}
                    >
                      <Icon name="refresh-cw" size={17} />
                      <span>
                        <strong>
                          {action === 'scan'
                            ? 'Starting scan…'
                            : 'Scan all libraries'}
                        </strong>
                        <small>Ask Jellyfin to refresh its media index</small>
                      </span>
                      <Icon name="arrow-right" size={15} />
                    </button>
                    <button
                      className="settings-action-tile settings-action-danger"
                      type="button"
                      onClick={() => setConfirm({ type: 'restart' })}
                      disabled={Boolean(action)}
                    >
                      <Icon name="power" size={17} />
                      <span>
                        <strong>Restart Jellyfin</strong>
                        <small>Disconnects active users briefly</small>
                      </span>
                      <Icon name="arrow-right" size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="settings-permission-note">
                  <Icon name="lock" size={15} /> Server-wide controls are
                  available to Jellyfin administrators.
                </div>
              )}
              {serverError && (
                <div className="settings-inline-error">{serverError}</div>
              )}
            </div>
          </section>

          <section className="advanced-settings-section" id="settings-users">
            <div className="settings-section-heading">
              <span className="settings-section-mark">04</span>
              <div>
                <p className="eyebrow">ACCESS & ACCOUNTS</p>
                <h2>User management</h2>
              </div>
            </div>
            <div className="advanced-settings-card">
              {isAdmin ? (
                <>
                  <form className="settings-create-user" onSubmit={addUser}>
                    <div className="settings-form-heading">
                      <div>
                        <strong>Create a Jellyfin user</strong>
                        <small>New accounts start with standard access.</small>
                      </div>
                      <Icon name="user-plus" size={18} />
                    </div>
                    <div className="settings-user-fields">
                      <label>
                        <span>USERNAME</span>
                        <input
                          value={newUserName}
                          onChange={(event) =>
                            setNewUserName(event.target.value)
                          }
                          autoComplete="off"
                          maxLength={64}
                          required
                        />
                      </label>
                      <label>
                        <span>TEMPORARY PASSWORD</span>
                        <input
                          type="password"
                          value={newUserPassword}
                          onChange={(event) =>
                            setNewUserPassword(event.target.value)
                          }
                          autoComplete="new-password"
                          required
                        />
                      </label>
                      <button
                        className="settings-primary-button"
                        type="submit"
                        disabled={action === 'create-user'}
                      >
                        <Icon name="plus" size={15} />{' '}
                        {action === 'create-user' ? 'Creating…' : 'Create user'}
                      </button>
                    </div>
                    <p className="settings-security-hint">
                      <Icon name="shield" size={13} /> Administrator access is
                      never granted to a new account here.
                    </p>
                  </form>
                  <div className="settings-user-list-heading">
                    <strong>Server users</strong>
                    <button
                      type="button"
                      onClick={loadUsers}
                      disabled={usersLoading}
                    >
                      <Icon name="refresh-cw" size={13} />{' '}
                      {usersLoading ? 'Refreshing' : 'Refresh'}
                    </button>
                  </div>
                  {users.length ? (
                    <div className="settings-user-list">
                      {users.map((user) => (
                        <div className="settings-user-item" key={user.Id}>
                          <span className="settings-user-avatar">
                            {user.Name?.slice(0, 1)?.toUpperCase() || '?'}
                          </span>
                          <span className="settings-user-name">
                            <strong>{user.Name}</strong>
                            <small>
                              {user.Policy?.IsAdministrator
                                ? 'Administrator'
                                : user.Policy?.IsDisabled
                                  ? 'Disabled account'
                                  : 'Standard access'}
                            </small>
                          </span>
                          {user.Id === session.userId ? (
                            <span className="settings-you-tag">YOU</span>
                          ) : (
                            <button
                              type="button"
                              className="settings-user-delete"
                              aria-label={`Delete ${user.Name}`}
                              title={`Delete ${user.Name}`}
                              disabled={action === `delete-${user.Id}`}
                              onClick={() =>
                                setConfirm({ type: 'delete-user', user })
                              }
                            >
                              <Icon name="trash" size={15} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="settings-empty-users">
                      {usersLoading
                        ? 'Loading users…'
                        : 'No users returned by the server.'}
                    </div>
                  )}
                  {userError && (
                    <div className="settings-inline-error">{userError}</div>
                  )}
                </>
              ) : (
                <div className="settings-permission-note">
                  <Icon name="lock" size={15} /> User management is available to
                  Jellyfin administrators. Your account is connected as{' '}
                  <strong>{session.userName}</strong>.
                </div>
              )}
            </div>
          </section>

          <section
            className="advanced-settings-section"
            id="settings-shortcuts"
          >
            <div className="settings-section-heading">
              <span className="settings-section-mark">05</span>
              <div>
                <p className="eyebrow">KEYBOARD & SYSTEM MEDIA KEYS</p>
                <h2>Controls</h2>
              </div>
            </div>
            <div className="advanced-settings-card settings-shortcuts-grid">
              {[
                ['Play or pause', 'Space'],
                ['Seek five seconds', '← / →'],
                ['Previous or next track', 'Shift + ← / →'],
                ['Previous or next track', 'P / N'],
                ['Open playback queue', 'Q'],
                ['Toggle full-screen player', 'F'],
                ['Focus library search', 'Ctrl / ⌘ + K'],
                ['System media controls', 'Play · Pause · Skip'],
              ].map(([label, shortcut]) => (
                <div className="settings-shortcut" key={`${label}-${shortcut}`}>
                  <span>{label}</span>
                  <kbd>{shortcut}</kbd>
                </div>
              ))}
            </div>
          </section>

          <footer className="settings-page-footer">
            <span>MONOFORM / BUILD 01</span>
            <span>CONNECTED TO JELLYFIN</span>
          </footer>
        </div>
      </div>

      {confirm && (
        <div className="dialog-scrim" role="presentation">
          <section
            className="confirm-dialog settings-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="settings-confirm-title"
          >
            <p className="eyebrow">
              {confirm.type === 'restart' ? 'SERVER ACTION' : 'USER MANAGEMENT'}
            </p>
            <h2 id="settings-confirm-title">
              {confirm.type === 'restart'
                ? 'Restart Jellyfin?'
                : `Delete ${confirm.user.Name}?`}
            </h2>
            <p>
              {confirm.type === 'restart'
                ? 'Playback and server connections will stop while Jellyfin restarts. It may take a moment to become available again.'
                : 'This removes the account from this Jellyfin server. This action cannot be undone.'}
            </p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="dialog-danger"
                onClick={() =>
                  confirm.type === 'restart'
                    ? confirmRestart()
                    : removeUser(confirm.user)
                }
              >
                {confirm.type === 'restart' ? 'Restart server' : 'Delete user'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
