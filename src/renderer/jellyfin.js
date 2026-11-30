const CLIENT = {
  name: 'Monoform',
  device: 'Desktop',
  version: '1.0.0',
};

function deviceId() {
  let id = localStorage.getItem('jf_device_id');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('jf_device_id', id);
  }
  return id;
}

function authHeader(token) {
  const parts = [
    `Client="${CLIENT.name}"`,
    `Device="${CLIENT.device}"`,
    `DeviceId="${deviceId()}"`,
    `Version="${CLIENT.version}"`,
  ];
  if (token) parts.push(`Token="${token}"`);
  return 'MediaBrowser ' + parts.join(', ');
}

export function normalizeHost(host) {
  let h = (host || '').trim();
  if (!/^https?:\/\//i.test(h)) h = 'http://' + h;
  return h.replace(/\/+$/, '');
}

function cacheMediaUrl(kind, url, key) {
  return window.api?.cache?.wrapUrl?.(kind, url, key) || url;
}

async function request(host, path, token, options = {}) {
  const { method = 'GET', body } = options;
  const res = await window.api.jellyfin.request({
    url: `${normalizeHost(host)}${path}`,
    method,
    headers: { Authorization: authHeader(token) },
    ...(body !== undefined
      ? {
          headers: {
            Authorization: authHeader(token),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) {
    const message =
      res.data?.Message ||
      res.data?.message ||
      res.error ||
      `Jellyfin request failed (${res.status || 'network error'})`;
    throw new Error(message);
  }
  return res.data;
}

function itemsPath(params) {
  return `/Items?${new URLSearchParams(params).toString()}`;
}

async function getAllItems(host, token, params, pageSize = 200) {
  const items = [];
  let startIndex = 0;
  let totalCount = Infinity;

  while (startIndex < totalCount) {
    const data = await request(
      host,
      itemsPath({ ...params, StartIndex: startIndex, Limit: pageSize }),
      token,
    );
    const page = data?.Items || [];
    if (!page.length) break;
    items.push(...page);
    startIndex += page.length;
    totalCount = Number.isFinite(data?.TotalRecordCount)
      ? data.TotalRecordCount
      : Infinity;
  }

  return items;
}

export async function authenticate(host, username, password) {
  const res = await window.api.jellyfin.request({
    url: `${normalizeHost(host)}/Users/AuthenticateByName`,
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ Username: username, Pw: password }),
  });
  if (!res.ok)
    throw new Error(
      res.data?.Message ||
        res.data?.message ||
        res.error ||
        'Authentication failed',
    );
  return res.data; // { AccessToken, User, ServerId, ... }
}

export function getServerInfo(host, token) {
  return request(host, '/System/Info/Public', token);
}

export function getCurrentUser(host, token, userId) {
  return request(host, `/Users/${encodeURIComponent(userId)}`, token);
}

export function getServerConfiguration(host, token) {
  return request(host, '/System/Configuration', token);
}

export function updateServerConfiguration(host, token, configuration) {
  return request(host, '/System/Configuration', token, {
    method: 'POST',
    body: configuration,
  });
}

export function refreshServerLibrary(host, token) {
  return request(host, '/Library/Refresh', token, { method: 'POST' });
}

export function restartServer(host, token) {
  return request(host, '/System/Restart', token, { method: 'POST' });
}

export function getServerUsers(host, token) {
  return request(host, '/Users', token);
}

export function createServerUser(host, token, name, password) {
  return request(host, '/Users/New', token, {
    method: 'POST',
    body: { Name: name, Password: password },
  });
}

export function deleteServerUser(host, token, userId) {
  return request(host, `/Users/${encodeURIComponent(userId)}`, token, {
    method: 'DELETE',
  });
}

export async function getAlbums(host, token, userId) {
  return getAllItems(host, token, {
    IncludeItemTypes: 'MusicAlbum',
    Recursive: true,
    SortBy: 'SortName',
    userId,
  });
}

export async function getPlaylists(host, token, userId) {
  return getAllItems(host, token, {
    IncludeItemTypes: 'Playlist',
    Recursive: true,
    userId,
  });
}

export async function getPlaylistItems(host, token, userId, playlistId) {
  const params = new URLSearchParams({ userId, enableUserData: 'true' });
  const data = await request(
    host,
    `/Playlists/${encodeURIComponent(playlistId)}/Items?${params}`,
    token,
  );
  return data?.Items || [];
}

export async function createPlaylist(host, token, userId, name, ids = []) {
  const params = new URLSearchParams({ name, userId, mediaType: 'Audio' });
  ids.forEach((id) => params.append('ids', id));
  return request(host, `/Playlists?${params}`, token, {
    method: 'POST',
    body: { Name: name, Ids: ids, UserId: userId, MediaType: 'Audio' },
  });
}

export async function updatePlaylist(host, token, playlistId, name) {
  return request(host, `/Playlists/${encodeURIComponent(playlistId)}`, token, {
    method: 'POST',
    body: { Name: name },
  });
}

export async function removeFromPlaylist(host, token, playlistId, itemId) {
  const params = new URLSearchParams({ entryIds: itemId });
  return request(
    host,
    `/Playlists/${encodeURIComponent(playlistId)}/Items?${params}`,
    token,
    { method: 'DELETE' },
  );
}

export async function addToPlaylist(host, token, userId, playlistId, ids) {
  const params = new URLSearchParams({ userId });
  ids.forEach((id) => params.append('ids', id));
  return request(
    host,
    `/Playlists/${encodeURIComponent(playlistId)}/Items?${params}`,
    token,
    { method: 'POST' },
  );
}

export async function setFavorite(host, token, userId, itemId, favorite) {
  const params = new URLSearchParams({ userId });
  return request(
    host,
    `/UserFavoriteItems/${encodeURIComponent(itemId)}?${params}`,
    token,
    { method: favorite ? 'POST' : 'DELETE' },
  );
}

export async function deleteLibraryItem(host, token, itemId) {
  return request(host, `/Items/${encodeURIComponent(itemId)}`, token, {
    method: 'DELETE',
  });
}

export async function downloadItems(host, token, items) {
  const headers = { Authorization: authHeader(token) };
  const result = await window.api.jellyfin.download({
    items: items.map((item) => ({
      url: `${normalizeHost(host)}/Items/${encodeURIComponent(item.Id)}/Download`,
      name: item.Name,
      extension: item.Container || item.Path?.split('.').pop() || 'mp3',
    })),
    headers,
  });
  if (!result?.ok && !result?.canceled) {
    throw new Error(result?.error || 'Download failed.');
  }
  return result;
}

export async function getAlbumTracks(host, token, userId, albumId) {
  return getAllItems(host, token, {
    ParentId: albumId,
    IncludeItemTypes: 'Audio',
    SortBy: 'IndexNumber',
    userId,
  });
}

export function getImageUrl(host, itemId, token, imageTag = '') {
  if (!itemId) return null;
  const params = new URLSearchParams({
    maxHeight: '400',
    quality: '90',
    api_key: token,
  });
  if (imageTag) params.set('tag', imageTag);
  const url = `${normalizeHost(host)}/Items/${encodeURIComponent(itemId)}/Images/Primary?${params}`;
  return cacheMediaUrl('image', url, `${itemId}:${imageTag || 'primary'}`);
}

export function getStreamUrl(
  host,
  token,
  userId,
  itemId,
  startSeconds = 0,
  audioBitRate = 192000,
  cacheVersion = '',
) {
  const base = normalizeHost(host);
  const params = new URLSearchParams({
    ApiKey: token,
    userId,
    deviceId: deviceId(),
    audioCodec: 'mp3',
    static: 'false',
    audioBitRate: String(audioBitRate),
  });
  if (startSeconds > 0) {
    params.set('startTimeTicks', String(Math.floor(startSeconds * 10_000_000)));
  }
  const url = `${base}/Audio/${encodeURIComponent(itemId)}/universal?${params.toString()}`;
  return cacheMediaUrl(
    'audio',
    url,
    `${itemId}:${audioBitRate}:${cacheVersion}`,
  );
}

export async function getAllTracks(host, token, userId, pageSize = 300) {
  return getAllItems(
    host,
    token,
    {
      IncludeItemTypes: 'Audio',
      Recursive: true,
      SortBy: 'SortName',
      userId,
    },
    Math.min(Math.max(pageSize, 1), 500),
  );
}

export async function getRecentAlbums(host, token, userId, limit = 12) {
  const data = await request(
    host,
    `/Items/Latest?${new URLSearchParams({ IncludeItemTypes: 'MusicAlbum', Limit: String(limit), userId })}`,
    token,
  );
  return Array.isArray(data) ? data : [];
}

export async function getRecentlyPlayed(host, token, userId, limit = 40) {
  const data = await request(
    host,
    itemsPath({
      Filters: 'IsPlayed',
      SortBy: 'DatePlayed',
      SortOrder: 'Descending',
      IncludeItemTypes: 'Audio',
      Recursive: true,
      Limit: limit,
      userId,
    }),
    token,
  );
  return data?.Items || [];
}

export async function getFavoriteAlbums(host, token, userId) {
  return getAllItems(host, token, {
    Filters: 'IsFavorite',
    IncludeItemTypes: 'MusicAlbum',
    Recursive: true,
    SortBy: 'SortName',
    userId,
  });
}

export async function getFavoriteTracks(host, token, userId) {
  return getAllItems(host, token, {
    Filters: 'IsFavorite',
    IncludeItemTypes: 'Audio',
    Recursive: true,
    SortBy: 'SortName',
    userId,
  });
}

export async function getArtists(host, token, userId) {
  return getAllItems(host, token, {
    IncludeItemTypes: 'MusicArtist',
    Recursive: true,
    SortBy: 'SortName',
    userId,
  });
}

export async function getArtistAlbums(host, token, userId, artistId) {
  return getAllItems(host, token, {
    AlbumArtistIds: artistId,
    IncludeItemTypes: 'MusicAlbum',
    Recursive: true,
    SortBy: 'ProductionYear,SortName',
    userId,
  });
}

export async function getInstantMix(host, token, userId, itemId) {
  const params = new URLSearchParams({ userId, Limit: '100' });
  const data = await request(
    host,
    `/Items/${encodeURIComponent(itemId)}/InstantMix?${params}`,
    token,
  );
  return data?.Items || (Array.isArray(data) ? data : []);
}

export function formatDuration(ticks) {
  const total = Math.floor((ticks || 0) / 10_000_000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
