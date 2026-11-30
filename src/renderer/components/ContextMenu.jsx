import Icon from './Icon';

export default function ContextMenu({ menu, isFavorite, onAction }) {
  if (!menu) return null;
  const isAlbum = menu.type === 'album';
  const isPlaylist = menu.type === 'playlist';
  const isPlaylistSong = menu.type === 'playlist-song';

  return (
    <div
      className="context-menu"
      style={{ left: menu.x, top: menu.y }}
      role="menu"
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="context-menu-heading">{menu.item.Name}</div>
      {isPlaylist ? (
        <>
          <button role="menuitem" onClick={() => onAction('playPlaylist')}>
            <Icon name="play" size={15} />
            Play playlist
          </button>
          <button role="menuitem" onClick={() => onAction('renamePlaylist')}>
            <Icon name="edit" size={15} />
            Rename playlist
          </button>
          <div className="context-menu-divider" />
          <button
            role="menuitem"
            className="context-menu-danger"
            onClick={() => onAction('deletePlaylist')}
          >
            <Icon name="trash" size={15} />
            Delete playlist
          </button>
        </>
      ) : (
        <>
          <button role="menuitem" onClick={() => onAction('playNext')}>
            <Icon name="corner-up-right" size={15} />
            {isAlbum ? 'Play album next' : 'Play next'}
          </button>
          <button role="menuitem" onClick={() => onAction('queue')}>
            <Icon name="plus" size={15} />
            {isAlbum ? 'Add album to queue' : 'Add to queue'}
          </button>
          {isAlbum && (
            <button role="menuitem" onClick={() => onAction('radio')}>
              <Icon name="radio" size={15} />
              Start album radio
            </button>
          )}
          <button role="menuitem" onClick={() => onAction('download')}>
            <Icon name="download" size={15} />
            {isAlbum ? 'Download all tracks' : 'Download track'}
          </button>
          <button role="menuitem" onClick={() => onAction('favorite')}>
            <Icon name="heart" size={15} />
            {isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          </button>
          <button role="menuitem" onClick={() => onAction('playlist')}>
            <Icon name="playlist" size={15} />
            Add to playlist
          </button>
          {isPlaylistSong && (
            <>
              <div className="context-menu-divider" />
              <button
                role="menuitem"
                className="context-menu-danger"
                onClick={() => onAction('removeFromPlaylist')}
              >
                <Icon name="minus" size={15} />
                Remove from playlist
              </button>
            </>
          )}
          <div className="context-menu-divider" />
          <button
            role="menuitem"
            className="context-menu-danger"
            onClick={() => onAction('delete')}
          >
            <Icon name="trash" size={15} />
            Delete from server
          </button>
        </>
      )}
    </div>
  );
}
