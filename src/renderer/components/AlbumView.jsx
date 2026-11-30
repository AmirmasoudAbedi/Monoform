import { useState, useEffect } from 'react';
import {
  getAlbumTracks,
  getImageUrl,
  formatDuration,
  getArtistAlbums,
} from '../jellyfin';
import Icon from './Icon';
import { TrackSkeletonList } from './Skeletons';
import AlbumCard from './AlbumCard';

export default function AlbumView({
  album,
  host,
  token,
  userId,
  onPlay,
  currentTrackId,
  onSelectAlbum,
  onContextMenu,
  onToggleFavorite,
  isFavorite,
  onRadio,
  radioLoading,
}) {
  const [tracks, setTracks] = useState([]);
  const [moreAlbums, setMoreAlbums] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const cover = getImageUrl(
    host,
    album.Id,
    token,
    album.ImageTags?.Primary || album.PrimaryImageTag,
  );

  // Jellyfin returns Artists (strings) and ArtistItems (objects with Id).
  // We use ArtistItems if available to link to "More by".
  const artistNames = album.Artists?.length
    ? album.Artists.join(', ')
    : album.AlbumArtist || 'Unknown';
  const primaryArtistId = album.ArtistItems?.[0]?.Id || album.AlbumArtistId;

  async function playRelatedAlbum(relatedAlbum) {
    try {
      const relatedTracks = await getAlbumTracks(
        host,
        token,
        userId,
        relatedAlbum.Id,
      );
      if (relatedTracks.length) onPlay(relatedTracks, 0);
    } catch (error) {
      setLoadError(error.message || 'Could not play this album.');
    }
  }

  useEffect(() => {
    let cancelled = false;
    setTracks([]);
    setMoreAlbums([]);
    setLoadError('');
    setLoading(true);
    Promise.allSettled([
      getAlbumTracks(host, token, userId, album.Id),
      primaryArtistId
        ? getArtistAlbums(host, token, userId, primaryArtistId)
        : Promise.resolve([]),
    ])
      .then(([albumResult, artistResult]) => {
        if (cancelled) return;
        if (albumResult.status === 'fulfilled') {
          setTracks(albumResult.value);
        } else {
          setLoadError(
            albumResult.reason.message || 'Could not load this album.',
          );
        }
        if (artistResult.status === 'fulfilled') {
          setMoreAlbums(
            artistResult.value
              .filter((item) => item.Id !== album.Id)
              .slice(0, 6),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [album.Id, host, token, userId, primaryArtistId]);

  return (
    <div className="album-view">
      <div
        className="album-hero"
        onContextMenu={(event) => onContextMenu?.(event, album, 'album')}
      >
        <div
          className="album-hero-bg"
          style={cover ? { backgroundImage: `url("${cover}")` } : {}}
        />
        <div className="album-hero-inner">
          <div className="album-hero-cover">
            {cover ? (
              <img src={cover} alt={album.Name} />
            ) : (
              <div className="cover-fallback">
                <Icon name="music" size={34} />
              </div>
            )}
          </div>
          <div className="album-hero-meta">
            <div className="eyebrow">Album</div>
            <h1>{album.Name}</h1>
            <div className="album-hero-sub">
              <span className="artist-highlight">{artistNames}</span>
              {album.ProductionYear ? ` • ${album.ProductionYear}` : ''} •{' '}
              {tracks.length} tracks
            </div>
            <button
              className="play-album-btn"
              onClick={() => tracks.length && onPlay(tracks, 0)}
              disabled={!tracks.length}
            >
              <Icon name="play" size={13} /> Play
            </button>
            <button
              className="album-radio-button"
              onClick={() => onRadio?.(album)}
              disabled={radioLoading}
              title="Start a radio mix based on this album"
            >
              <Icon name="radio" size={15} />
              {radioLoading ? 'Building mix' : 'Radio'}
            </button>
            <button
              className={`album-favorite-hero ${isFavorite?.(album) ? 'is-favorite' : ''}`}
              onClick={() => onToggleFavorite?.(album)}
              aria-label={
                isFavorite?.(album)
                  ? 'Remove from favorites'
                  : 'Add to favorites'
              }
            >
              <Icon name="heart" size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="track-list">
        {loadError && (
          <div className="empty" role="alert">
            {loadError}
          </div>
        )}
        {!loadError && loading && <TrackSkeletonList count={7} />}
        {!loadError && !loading && tracks.length === 0 && (
          <div className="empty">No tracks found in this album.</div>
        )}
        {tracks.map((track, i) => {
          const isPlaying = track.Id === currentTrackId;
          return (
            <div
              key={track.Id}
              className={`track-row ${isPlaying ? 'playing' : ''}`}
              onClick={() => onPlay(tracks, i)}
              onContextMenu={(event) => onContextMenu?.(event, track, 'song')}
            >
              <div className="track-num">
                {isPlaying ? (
                  <span className="playing-bars">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  i + 1
                )}
              </div>
              <div className="track-name">{track.Name}</div>
              <div className="track-artist">
                {track.Artists?.join(', ') || artistNames}
              </div>
              <div className="track-duration">
                {formatDuration(track.RunTimeTicks)}
              </div>
              <div className="track-actions">
                <button
                  className="track-play-btn"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPlay(tracks, i);
                  }}
                  aria-label={`Play ${track.Name}`}
                >
                  <Icon name="play" size={15} />
                </button>
                <button
                  className={`track-favorite-btn ${isFavorite?.(track) ? 'is-favorite' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleFavorite?.(track);
                  }}
                  aria-label={
                    isFavorite?.(track)
                      ? 'Remove from favorites'
                      : 'Add to favorites'
                  }
                >
                  <Icon name="heart" size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {moreAlbums.length > 0 && (
        <div className="more-by-artist">
          <h3>More by {album.ArtistItems?.[0]?.Name || album.AlbumArtist}</h3>
          <div className="album-grid compact">
            {moreAlbums.map((a) => {
              return (
                <AlbumCard
                  key={a.Id}
                  album={a}
                  host={host}
                  token={token}
                  onSelect={onSelectAlbum}
                  onPlay={playRelatedAlbum}
                  onContextMenu={onContextMenu}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
