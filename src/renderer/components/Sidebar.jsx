import Icon from './Icon';
import BrandMark from './BrandMark';

export default function Sidebar({
  page,
  setPage,
  onLogout,
  onOpenSettings,
  userName,
  settingsActive,
}) {
  const groups = [
    {
      label: 'Discover',
      items: [
        { id: 'home', label: 'For You', icon: 'sparkle' },
        { id: 'albums', label: 'Library', icon: 'library' },
        { id: 'artists', label: 'Artists', icon: 'artist' },
        { id: 'songs', label: 'Songs', icon: 'music' },
      ],
    },
    {
      label: 'My Music',
      items: [
        { id: 'recent', label: 'Recently Played', icon: 'clock' },
        { id: 'favorites', label: 'Favorites', icon: 'heart' },
        { id: 'playlists', label: 'Playlists', icon: 'playlist' },
      ],
    },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">
          <BrandMark size={26} />
        </div>
        <div className="brand-text">
          monoform<span className="brand-period">.</span>
        </div>
      </div>

      {groups.map((g) => (
        <div key={g.label} className="sidebar-group">
          <div className="sidebar-label">{g.label}</div>
          {g.items.map((it) => (
            <button
              key={it.id}
              className={`nav-item ${!settingsActive && page === it.id ? 'active' : ''}`}
              onClick={() => setPage(it.id)}
            >
              <span className="nav-icon">
                <Icon name={it.icon} size={16} />
              </span>
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      ))}

      <div className="sidebar-spacer" />

      <div className="sidebar-footer">
        <button
          className={`nav-item ${settingsActive ? 'active' : ''}`}
          onClick={onOpenSettings}
        >
          <span className="nav-icon">
            <Icon name="settings" size={16} />
          </span>
          <span>Settings</span>
        </button>
        <div className="user-chip">
          <div className="user-avatar">
            {userName?.[0]?.toUpperCase() || '?'}
          </div>
          <div className="user-meta">
            <div className="user-name">{userName}</div>
            <button className="logout-link" onClick={onLogout}>
              Disconnect
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
