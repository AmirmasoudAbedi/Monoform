import Icon from './Icon';
import ProgressBar from './ProgressBar';

export default function FullscreenPlayer({
  track,
  coverUrl,
  isPlaying,
  currentTime,
  duration,
  onPlayPause,
  onSeek,
  onNext,
  onPrev,
  shuffle,
  repeatMode,
  onShuffle,
  onRepeat,
  onClose,
  onOpenQueue,
  queueCount,
  queueOpen,
}) {
  return (
    <div className="fs-player">
      <div className="fs-bg" />

      <div className="fs-top">
        <button className="fs-icon-btn" onClick={onClose} title="Close (Esc)">
          <Icon name="close" size={17} />
        </button>
        <div className="fs-top-right">
          <span className="fs-now">Now Playing</span>
          <button
            className={`fs-icon-btn fs-queue-button ${queueOpen ? 'is-active' : ''}`}
            onClick={onOpenQueue}
            aria-label={`Open playback queue, ${queueCount} tracks`}
            aria-expanded={queueOpen}
            title={`Queue · ${queueCount} tracks`}
          >
            <Icon name="list" size={16} />
            <span>{queueCount}</span>
          </button>
        </div>
      </div>

      <div className="fs-body">
        <div className="fs-art-wrap">
          <div className="fs-art-glow" />
          {coverUrl ? (
            <img className="fs-art" src={coverUrl} alt={track?.Name} />
          ) : (
            <div className="fs-art fs-art-fallback">
              <Icon name="music" size={58} />
            </div>
          )}
        </div>

        <div className="fs-meta">
          <div className="fs-title">{track?.Name || 'Nothing playing'}</div>
          <div className="fs-artist">{track?.Artists?.join(', ') || '—'}</div>
          {track?.Album && <div className="fs-album">{track.Album}</div>}
        </div>

        <ProgressBar
          currentTime={currentTime}
          duration={duration}
          onSeek={onSeek}
          className="fs-progress-wrap"
          waveformSeed={track?.Id}
          isPlaying={isPlaying}
        />

        <div className="fs-controls">
          <button
            className={`fs-ctrl playback-mode-btn ${shuffle ? 'is-active' : ''}`}
            onClick={onShuffle}
            title={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
            aria-label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
          >
            <Icon name="shuffle" size={17} />
          </button>
          <button className="fs-ctrl" onClick={onPrev} title="Previous">
            <Icon name="previous" size={19} />
          </button>
          <button className="fs-play" onClick={onPlayPause}>
            <Icon name={isPlaying ? 'pause' : 'play'} size={21} />
          </button>
          <button className="fs-ctrl" onClick={onNext} title="Next">
            <Icon name="next" size={19} />
          </button>
          <button
            className={`fs-ctrl playback-mode-btn ${repeatMode !== 'off' ? 'is-active' : ''}`}
            onClick={onRepeat}
            title={`Repeat ${repeatMode}`}
            aria-label={`Repeat ${repeatMode}`}
          >
            <Icon
              name={repeatMode === 'one' ? 'repeatOne' : 'repeat'}
              size={17}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
