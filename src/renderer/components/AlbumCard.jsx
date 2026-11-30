import { getImageUrl } from '../jellyfin';
import Icon from './Icon';

export default function AlbumCard({
  album,
  host,
  token,
  onSelect,
  onPlay,
  onContextMenu,
}) {
  const cover = getImageUrl(
    host,
    album.Id,
    token,
    album.ImageTags?.Primary || album.PrimaryImageTag,
  );

  return (
    <article
      className="album-card"
      onContextMenu={(event) => onContextMenu?.(event, album, 'album')}
    >
      <div className="album-cover">
        <button
          type="button"
          className="album-cover-open"
          onClick={() => onSelect(album)}
          aria-label={`Open ${album.Name}`}
        >
          {cover ? (
            <img src={cover} alt={album.Name} loading="lazy" />
          ) : (
            <span className="cover-fallback">
              <Icon name="music" size={28} />
            </span>
          )}
        </button>
        <div className="album-play-overlay">
          <button
            type="button"
            className="album-action-btn album-play-action"
            onClick={() => onPlay?.(album)}
            aria-label={`Play ${album.Name}`}
            title="Play album"
          >
            <Icon name="play" size={17} />
          </button>
        </div>
      </div>
      <button
        type="button"
        className="album-name album-name-button"
        onClick={() => onSelect(album)}
        title={album.Name}
      >
        {album.Name}
      </button>
      <div className="album-artist">
        {album.AlbumArtist || album.Artists?.[0] || 'Unknown'}
      </div>
    </article>
  );
}
