export function AlbumSkeletonGrid({ count = 8, compact = false }) {
  return (
    <div
      className={`album-grid skeleton-grid ${compact ? 'compact' : ''}`}
      role="status"
      aria-label="Loading albums"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-album-card" key={index} aria-hidden="true">
          <div className="skeleton-shape skeleton-cover" />
          <div className="skeleton-shape skeleton-line skeleton-line-title" />
          <div className="skeleton-shape skeleton-line skeleton-line-meta" />
        </div>
      ))}
    </div>
  );
}

export function TrackSkeletonList({ count = 6 }) {
  return (
    <div
      className="track-list skeleton-track-list"
      role="status"
      aria-label="Loading tracks"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-track-row" key={index} aria-hidden="true">
          <div className="skeleton-shape skeleton-track-index" />
          <div className="skeleton-shape skeleton-track-title" />
          <div className="skeleton-shape skeleton-track-artist" />
          <div className="skeleton-shape skeleton-track-duration" />
        </div>
      ))}
    </div>
  );
}
