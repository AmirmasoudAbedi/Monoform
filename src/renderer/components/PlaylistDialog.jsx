import { useState } from 'react';
import Icon from './Icon';

export default function PlaylistDialog({
  playlists,
  canChoose = true,
  onClose,
  onChoose,
  onCreate,
}) {
  const [name, setName] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  async function submitCreate(event) {
    event.preventDefault();
    const value = name.trim();
    if (!value || working) return;
    setWorking(true);
    setError('');
    try {
      await onCreate(value);
    } catch (reason) {
      setError(reason.message || 'Could not create the playlist.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <div
      className="dialog-scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="playlist-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-dialog-title"
      >
        <div className="dialog-heading-row">
          <div>
            <p className="eyebrow">Your collection</p>
            <h2 id="playlist-dialog-title">Add to playlist</h2>
          </div>
          <button
            type="button"
            className="dialog-close"
            onClick={onClose}
            aria-label="Close"
          >
            <Icon name="close" size={17} />
          </button>
        </div>
        {canChoose && (
          <div className="playlist-choices">
            {playlists.map((playlist) => (
              <button
                type="button"
                key={playlist.Id}
                onClick={async () => {
                  setWorking(true);
                  setError('');
                  try {
                    await onChoose(playlist);
                  } catch (reason) {
                    setError(
                      reason.message || 'Could not add to this playlist.',
                    );
                  } finally {
                    setWorking(false);
                  }
                }}
                disabled={working}
              >
                <Icon name="playlist" size={16} />
                <span>{playlist.Name}</span>
                <Icon name="next" size={14} />
              </button>
            ))}
            {!playlists.length && (
              <p className="dialog-empty">
                No playlists yet. Create one below.
              </p>
            )}
          </div>
        )}
        {!canChoose && (
          <p className="dialog-empty playlist-empty-message">
            Create a playlist to start organizing your music.
          </p>
        )}
        <form className="playlist-create-form" onSubmit={submitCreate}>
          <label htmlFor="new-playlist-name">New playlist</label>
          <div className="playlist-create-row">
            <input
              id="new-playlist-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Give it a name"
              maxLength={80}
            />
            <button type="submit" disabled={!name.trim() || working}>
              {working ? 'Working…' : 'Create & add'}
            </button>
          </div>
        </form>
        {error && (
          <p className="dialog-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
