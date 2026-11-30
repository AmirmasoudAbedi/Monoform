import AlbumCard from './AlbumCard';
import { AlbumSkeletonGrid } from './Skeletons';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeView({
  recent,
  allAlbums,
  host,
  token,
  onSelect,
  stats,
  loading = false,
  onPlay,
  onContextMenu,
}) {
  const Card = ({ album }) => {
    return (
      <AlbumCard
        album={album}
        host={host}
        token={token}
        onSelect={onSelect}
        onPlay={onPlay}
        onContextMenu={onContextMenu}
      />
    );
  };

  return (
    <div className="home-view">
      <div className="home-header">
        <h1>{greeting()}</h1>
        <p className="home-sub">Here's what's fresh in your library</p>
      </div>

      <section className="library-stats" aria-label="Library statistics">
        <div className="stats-heading">
          <span>Collection index</span>
          <span>01—04</span>
        </div>
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-index">01</span>
            <strong>
              {loading ? (
                <span className="skeleton-shape skeleton-stat-value" />
              ) : (
                stats.albums.toLocaleString()
              )}
            </strong>
            <span>Albums</span>
          </div>
          <div className="stat-card">
            <span className="stat-index">02</span>
            <strong>
              {loading ? (
                <span className="skeleton-shape skeleton-stat-value" />
              ) : (
                stats.tracks.toLocaleString()
              )}
            </strong>
            <span>Tracks</span>
          </div>
          <div className="stat-card">
            <span className="stat-index">03</span>
            <strong>
              {loading ? (
                <span className="skeleton-shape skeleton-stat-value" />
              ) : (
                stats.artists.toLocaleString()
              )}
            </strong>
            <span>Artists</span>
          </div>
          <div className="stat-card">
            <span className="stat-index">04</span>
            <strong>
              {loading ? (
                <span className="skeleton-shape skeleton-stat-value" />
              ) : (
                `${stats.hours}h`
              )}
            </strong>
            <span>Listening time</span>
          </div>
        </div>
      </section>

      {(loading || recent.length > 0) && (
        <section className="home-section">
          <h2 className="section-title">Recently Added</h2>
          {loading ? (
            <AlbumSkeletonGrid count={6} compact />
          ) : (
            <div className="album-grid compact">
              {recent.slice(0, 6).map((a) => (
                <Card key={a.Id} album={a} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="home-section">
        <h2 className="section-title">Your Library</h2>
        {loading ? (
          <AlbumSkeletonGrid count={12} />
        ) : (
          <div className="album-grid">
            {allAlbums.slice(0, 24).map((a) => (
              <Card key={a.Id} album={a} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
