import Icon from './Icon';
import ProgressBar from './ProgressBar';

export default function Player({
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
  onOpenFullscreen,
  onOpenQueue,
  queueCount,
  queueOpen,
  isVisible,
}) {
  return (
    <div
      className={`player ${isVisible ? 'is-visible' : ''}`}
      aria-hidden={!isVisible}
      inert={!isVisible}
    >
      <button
        type="button"
        className="player-left"
        onClick={onOpenFullscreen}
        aria-label="Open now playing"
      >
        <div className="player-cover">
          {coverUrl ? (
            <img src={coverUrl} alt="" />
          ) : (
            <div className="cover-fallback sm">
              <Icon name="music" size={20} />
            </div>
          )}
        </div>
        <div className="player-meta">
          <div className="player-state">
            <span
              className={`player-state-mark ${isPlaying ? 'is-playing' : ''}`}
              aria-hidden="true"
            />
            <span>{isPlaying ? 'NOW PLAYING' : 'ON HOLD'}</span>
          </div>
          <div className="player-title">{track?.Name || 'Nothing playing'}</div>
          <div className="player-artist">
            {track?.Artists?.join(', ') || '—'}
          </div>
        </div>
      </button>

      <div className="player-center">
        <div className="player-buttons">
          <button
            className={`playback-mode-btn ${shuffle ? 'is-active' : ''}`}
            onClick={onShuffle}
            disabled={!track}
            title={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
            aria-label={shuffle ? 'Turn shuffle off' : 'Turn shuffle on'}
          >
            <Icon name="shuffle" size={15} />
          </button>
          <button onClick={onPrev} disabled={!track}>
            <Icon name="previous" size={17} />
          </button>
          <button className="play-btn" onClick={onPlayPause} disabled={!track}>
            <Icon name={isPlaying ? 'pause' : 'play'} size={15} />
          </button>
          <button onClick={onNext} disabled={!track}>
            <Icon name="next" size={17} />
          </button>
          <button
            className={`playback-mode-btn ${repeatMode !== 'off' ? 'is-active' : ''}`}
            onClick={onRepeat}
            disabled={!track}
            title={`Repeat ${repeatMode}`}
            aria-label={`Repeat ${repeatMode}`}
          >
            <Icon
              name={repeatMode === 'one' ? 'repeatOne' : 'repeat'}
              size={15}
            />
          </button>
          <button
            className={`player-queue-button ${queueOpen ? 'is-active' : ''}`}
            onClick={onOpenQueue}
            aria-label={`Open playback queue, ${queueCount} tracks`}
            aria-expanded={queueOpen}
            title={`Queue · ${queueCount} tracks`}
          >
            <Icon name="list" size={16} />
            <span>{queueCount}</span>
          </button>
        </div>
        <ProgressBar
          currentTime={currentTime}
          duration={duration}
          onSeek={onSeek}
          className="player-progress-row"
          waveformSeed={track?.Id}
          isPlaying={isPlaying}
        />
      </div>
    </div>
  );
}
