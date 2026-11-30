import AlbumCard from './AlbumCard';
import { AlbumSkeletonGrid } from './Skeletons';

export default function AlbumGrid({
  albums,
  host,
  token,
  onSelect,
  loading = false,
  onPlay,
  onContextMenu,
}) {
  if (loading) return <AlbumSkeletonGrid />;
  if (!albums.length) {
    return <div className="empty">No albums found</div>;
  }
  return (
    <div className="album-grid">
      {albums.map((album) => {
        return (
          <AlbumCard
            key={album.Id}
            album={album}
            host={host}
            token={token}
            onSelect={onSelect}
            onPlay={onPlay}
            onContextMenu={onContextMenu}
          />
        );
      })}
    </div>
  );
}
