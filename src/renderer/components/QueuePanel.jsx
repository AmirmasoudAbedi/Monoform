import Icon from './Icon';
import { formatDuration } from '../jellyfin';

export default function QueuePanel({
  queue,
  queueIndex,
  queueLabel,
  playerVisible,
  onClose,
  onPlay,
  onMove,
  onRemove,
  onSave,
  onClear,
}) {
  return (
    <div
      className={`queue-panel-scrim ${playerVisible ? 'has-player' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="queue-panel"
        aria-label="Playback queue"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="queue-panel-heading">
          <div>
            <p className="eyebrow">{queueLabel || 'Playback queue'}</p>
            <h2>Queue</h2>
          </div>
          <button
            className="queue-close"
            type="button"
            onClick={onClose}
            aria-label="Close queue"
            title="Close queue"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="queue-panel-summary">
          <span>{queue.length} tracks</span>
          {queueIndex >= 0 && queue[queueIndex] && (
            <span>
              Playing {queueIndex + 1} of {queue.length}
            </span>
          )}
        </div>

        <div className="queue-list" role="list" aria-label="Tracks in queue">
          {queue.length ? (
            queue.map((track, index) => {
              const isCurrent = index === queueIndex;
              const isPlayed = index < queueIndex;

              return (
                <div
                  className={`queue-row ${isCurrent ? 'is-current' : ''} ${isPlayed ? 'is-played' : ''}`}
                  key={`${track.Id}-${index}`}
                  role="listitem"
                >
                  <button
                    type="button"
                    className="queue-track"
                    onClick={() => onPlay(index)}
                    aria-current={isCurrent ? 'true' : undefined}
                    title={`Play ${track.Name}`}
                  >
                    <span className="queue-track-index">
                      {isCurrent ? (
                        <Icon name="volume-2" size={14} />
                      ) : (
                        String(index + 1).padStart(2, '0')
                      )}
                    </span>
                    <span className="queue-track-copy">
                      <strong>{track.Name}</strong>
                      <span>
                        {track.Artists?.join(', ') || 'Unknown artist'}
                        {track.Album ? ` · ${track.Album}` : ''}
                      </span>
                    </span>
                    <span className="queue-track-duration">
                      {formatDuration(track.RunTimeTicks)}
                    </span>
                  </button>
                  <div className="queue-row-actions">
                    <button
                      type="button"
                      onClick={() => onMove(index, index - 1)}
                      disabled={index === 0}
                      aria-label={`Move ${track.Name} up`}
                      title="Move up"
                    >
                      <Icon name="arrow-up" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMove(index, index + 1)}
                      disabled={index === queue.length - 1}
                      aria-label={`Move ${track.Name} down`}
                      title="Move down"
                    >
                      <Icon name="arrow-down" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(index)}
                      aria-label={`Remove ${track.Name} from queue`}
                      title="Remove from queue"
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="queue-empty">
              <Icon name="music" size={25} />
              <strong>Your queue is clear</strong>
              <span>Play a track or start a radio mix to fill it.</span>
            </div>
          )}
        </div>

        <div className="queue-panel-footer">
          <button type="button" onClick={onSave} disabled={!queue.length}>
            <Icon name="playlist" size={15} /> Save as playlist
          </button>
          <button
            type="button"
            className="queue-clear"
            onClick={onClear}
            disabled={!queue.length}
          >
            <Icon name="trash" size={15} /> Clear queue
          </button>
        </div>
      </aside>
    </div>
  );
}
