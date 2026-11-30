import { useState } from 'react';
import Icon from './Icon';

export default function PlaylistEditDialog({ playlist, onClose, onSave }) {
  const [name, setName] = useState(playlist.Name || '');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const value = name.trim();
    if (!value || working) return;
    setWorking(true);
    setError('');
    try {
      await onSave(value);
    } catch (reason) {
      setError(reason.message || 'Could not rename this playlist.');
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
        className="playlist-edit-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-edit-title"
      >
        <div className="dialog-heading-row">
          <div>
            <p className="eyebrow">Playlist settings</p>
            <h2 id="playlist-edit-title">Rename playlist</h2>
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
        <form className="playlist-edit-form" onSubmit={submit}>
          <label htmlFor="playlist-edit-name">Playlist name</label>
          <input
            id="playlist-edit-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            autoFocus
          />
          {error && (
            <p className="dialog-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" onClick={onClose} disabled={working}>
              Cancel
            </button>
            <button
              type="submit"
              className="playlist-edit-save"
              disabled={
                !name.trim() || name.trim() === playlist.Name || working
              }
            >
              {working ? 'Saving…' : 'Save name'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
