import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  protocol,
  Tray,
} from 'electron';
import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream, createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import started from 'electron-squirrel-startup';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'monoform-cache',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow = null;
let tray = null;
let trayImage = null;
let minimizeToTray = true;
let hasShownTrayHint = false;
let cacheWriteCount = 0;

const MAX_MEDIA_CACHE_BYTES = 8 * 1024 ** 3;
const MAX_METADATA_CACHE_BYTES = 512 * 1024 ** 2;
const MAX_CACHED_ASSET_BYTES = 512 * 1024 ** 2;
const IMAGE_CACHE_TTL = 24 * 60 * 60 * 1000;

const cacheDirectory = () => path.join(app.getPath('cache'), 'Monoform');

const cacheFile = (kind, key, extension) => {
  const hash = createHash('sha256').update(`${kind}:${key}`).digest('hex');
  return path.join(cacheDirectory(), kind, `${hash}.${extension}`);
};

async function readCachedJson(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return null;
  }
}

async function writeCachedJson(filePath, value) {
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(temporaryPath, JSON.stringify(value));
    await fs.rm(filePath, { force: true });
    await fs.rename(temporaryPath, filePath);
    cacheWriteCount += 1;
    if (cacheWriteCount % 16 === 0) void pruneCache();
  } catch {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
  }
}

async function pruneCacheDirectory(directory, extension, maxBytes) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(extension)) continue;
    const filePath = path.join(directory, entry.name);
    try {
      const stats = await fs.stat(filePath);
      files.push({ filePath, size: stats.size, lastUsed: stats.mtimeMs });
    } catch {}
  }
  let total = files.reduce((sum, file) => sum + file.size, 0);
  if (total <= maxBytes) return;
  files.sort((left, right) => left.lastUsed - right.lastUsed);
  for (const file of files) {
    if (total <= maxBytes) break;
    await fs.rm(file.filePath, { force: true }).catch(() => {});
    if (extension === '.bin') {
      await fs
        .rm(file.filePath.replace(/\.bin$/, '.json'), {
          force: true,
        })
        .catch(() => {});
    }
    total -= file.size;
  }
}

async function pruneCache() {
  await Promise.all([
    pruneCacheDirectory(
      path.join(cacheDirectory(), 'audio'),
      '.bin',
      MAX_MEDIA_CACHE_BYTES,
    ),
    pruneCacheDirectory(
      path.join(cacheDirectory(), 'image'),
      '.bin',
      MAX_MEDIA_CACHE_BYTES,
    ),
    pruneCacheDirectory(
      path.join(cacheDirectory(), 'metadata'),
      '.json',
      MAX_METADATA_CACHE_BYTES,
    ),
  ]);
}

async function directoryBytes(directory) {
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return 0;
  }
  const sizes = await Promise.all(
    entries.map(async (entry) => {
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) return directoryBytes(target);
      try {
        return (await fs.stat(target)).size;
      } catch {
        return 0;
      }
    }),
  );
  return sizes.reduce((sum, size) => sum + size, 0);
}

async function cacheInfo() {
  return { bytes: await directoryBytes(cacheDirectory()) };
}

async function saveMediaResponse(filePath, metadataPath, response) {
  const temporaryPath = `${filePath}.${randomUUID()}.tmp`;
  let size = 0;
  const sizeLimit = new Transform({
    transform(chunk, _encoding, callback) {
      size += chunk.length;
      if (size > MAX_CACHED_ASSET_BYTES) {
        callback(new Error('This media item exceeds the cache limit.'));
        return;
      }
      callback(null, chunk);
    },
  });

  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await pipeline(
      Readable.fromWeb(response.body),
      sizeLimit,
      createWriteStream(temporaryPath, { flags: 'wx' }),
    );
    await fs.rm(filePath, { force: true });
    await fs.rename(temporaryPath, filePath);
    await writeCachedJson(metadataPath, {
      size,
      contentType:
        response.headers.get('content-type') || 'application/octet-stream',
      cachedAt: Date.now(),
    });
    cacheWriteCount += 1;
    if (cacheWriteCount % 8 === 0) void pruneCache();
  } catch {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
  }
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
  if (!match) return null;
  let start = match[1] ? Number(match[1]) : null;
  let end = match[2] ? Number(match[2]) : null;
  if (start === null) {
    const suffixLength = end;
    if (!suffixLength) return { invalid: true };
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else if (end === null || end >= size) {
    end = size - 1;
  }
  if (start >= size || end < start) return { invalid: true };
  return { start, end };
}

async function serveCachedMedia(request, filePath, metadataPath) {
  const metadata = await readCachedJson(metadataPath);
  if (!metadata || !Number.isFinite(metadata.size)) return null;
  try {
    const stats = await fs.stat(filePath);
    if (!stats.isFile() || stats.size !== metadata.size) return null;
  } catch {
    return null;
  }
  await fs.utimes(filePath, new Date(), new Date()).catch(() => {});
  const range = parseByteRange(request.headers.get('range'), metadata.size);
  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'Content-Type': metadata.contentType || 'application/octet-stream',
  });
  if (range?.invalid) {
    headers.set('Content-Range', `bytes */${metadata.size}`);
    return new Response(null, { status: 416, headers });
  }
  const start = range?.start ?? 0;
  const end = range?.end ?? metadata.size - 1;
  headers.set('Content-Length', String(end - start + 1));
  if (range)
    headers.set('Content-Range', `bytes ${start}-${end}/${metadata.size}`);
  if (request.method === 'HEAD') {
    return new Response(null, { status: range ? 206 : 200, headers });
  }
  const stream = createReadStream(filePath, { start, end });
  return new Response(Readable.toWeb(stream), {
    status: range ? 206 : 200,
    headers,
  });
}

async function handleCachedMediaRequest(request) {
  const requestUrl = new URL(request.url);
  const kind = requestUrl.hostname;
  const source = requestUrl.searchParams.get('source');
  if (!['audio', 'image'].includes(kind) || !source) {
    return new Response('Invalid cached media URL.', { status: 400 });
  }
  let remoteUrl;
  try {
    remoteUrl = new URL(source);
  } catch {
    return new Response('Invalid media source URL.', { status: 400 });
  }
  if (!['http:', 'https:'].includes(remoteUrl.protocol)) {
    return new Response('Unsupported media source URL.', { status: 400 });
  }

  const key = requestUrl.searchParams.get('key') || source;
  const filePath = cacheFile(kind, `${source}:${key}`, 'bin');
  const metadataPath = cacheFile(kind, `${source}:${key}`, 'json');
  const cached = await readCachedJson(metadataPath);
  if (
    cached &&
    (kind === 'audio' || Date.now() - cached.cachedAt < IMAGE_CACHE_TTL)
  ) {
    const localResponse = await serveCachedMedia(
      request,
      filePath,
      metadataPath,
    );
    if (localResponse) return localResponse;
  }

  try {
    const response = await fetch(remoteUrl, {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
    });
    if (!response.ok || request.method === 'HEAD' || !response.body) {
      return response;
    }
    const cacheCopy = response.clone();
    void saveMediaResponse(filePath, metadataPath, cacheCopy);
    return response;
  } catch (error) {
    const localResponse = await serveCachedMedia(
      request,
      filePath,
      metadataPath,
    );
    if (localResponse) return localResponse;
    return new Response(error.message || 'Media is unavailable.', {
      status: 502,
    });
  }
}

const assetsDirectory = () =>
  app.isPackaged
    ? path.join(process.resourcesPath, 'assets')
    : path.join(__dirname, '../../assets');

const windowIconPath = () =>
  path.join(
    assetsDirectory(),
    process.platform === 'win32' ? 'monoform-icon.ico' : 'monoform-icon.png',
  );

const trayIconPath = () =>
  path.join(
    assetsDirectory(),
    process.platform === 'win32' ? 'tray-icon.ico' : 'tray-icon.png',
  );

const windowFromEvent = (event) => {
  const senderWindow = BrowserWindow.fromWebContents(event.sender);
  if (senderWindow && !senderWindow.isDestroyed()) return senderWindow;
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
};

const showMainWindow = () => {
  if (!app.isReady()) {
    app.whenReady().then(showMainWindow);
    return;
  }
  const window =
    mainWindow && !mainWindow.isDestroyed() ? mainWindow : createWindow();
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  updateTrayMenu();
};

const updateTrayMenu = () => {
  if (!tray) return;
  const visible = Boolean(mainWindow?.isVisible());
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Show Monoform',
        enabled: !visible,
        click: () => showMainWindow(),
      },
      {
        label: 'Hide to Tray',
        enabled: visible,
        click: () => hideMainWindow(),
      },
      { type: 'separator' },
      {
        label: 'Quit Monoform',
        click: () => app.quit(),
      },
    ]),
  );
};

const showTrayHint = () => {
  if (!tray) return;
  try {
    const options = {
      title: 'Monoform is still running',
      content:
        'Playback continues in the notification area. Click the tray icon to reopen.',
      noSound: true,
    };
    if (trayImage && !trayImage.isEmpty()) options.icon = trayImage;
    tray.displayBalloon(options);
  } catch {
    // Notification balloons are not available on every desktop environment.
  }
};

const hideMainWindow = () => {
  const window = mainWindow;
  if (!window || window.isDestroyed() || !window.isVisible()) return;
  window.hide();
  updateTrayMenu();
  if (!hasShownTrayHint) {
    hasShownTrayHint = true;
    showTrayHint();
  }
};

const createTray = () => {
  if (tray) return;
  const image = nativeImage.createFromPath(trayIconPath());
  if (image.isEmpty()) {
    console.warn(`Could not load the tray icon from ${trayIconPath()}.`);
    return;
  }
  trayImage = image;
  tray = new Tray(image);
  tray.setToolTip('Monoform — Jellyfin Audio');
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
  tray.on('balloon-click', () => showMainWindow());
  updateTrayMenu();
};

const createWindow = () => {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#f5f5f5',
    icon: windowIconPath(),
    frame: false, // REMOVE NATIVE TITLE BAR
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // Keep requestAnimationFrame running while hidden in the tray so
      // crossfades and the queue continue normally during background playback.
      backgroundThrottling: false,
    },
  });

  mainWindow = window;
  window.on('show', updateTrayMenu);
  window.on('hide', updateTrayMenu);
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
    updateTrayMenu();
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  return window;
};

if (started) {
  app.quit();
} else {
  const gotSingleInstanceLock = app.requestSingleInstanceLock();

  if (!gotSingleInstanceLock) {
    app.quit();
  } else {
    app.on('second-instance', () => showMainWindow());

    app.whenReady().then(() => {
      protocol.handle('monoform-cache', handleCachedMediaRequest);

      ipcMain.on('window-minimize', (event) => {
        const window = windowFromEvent(event);
        if (!window) return;
        if (minimizeToTray && tray) hideMainWindow();
        else window.minimize();
      });
      ipcMain.on('window:set-minimize-to-tray', (_event, enabled) => {
        minimizeToTray = Boolean(enabled);
      });
      ipcMain.on('window-maximize', (event) => {
        const window = windowFromEvent(event);
        if (!window) return;
        if (window.isMaximized()) window.unmaximize();
        else window.maximize();
      });
      ipcMain.on('window-close', (event) => {
        windowFromEvent(event)?.close();
      });

      ipcMain.handle('cache:get-info', () => cacheInfo());
      ipcMain.handle('cache:clear', async () => {
        await fs.rm(cacheDirectory(), { recursive: true, force: true });
        return cacheInfo();
      });

      ipcMain.handle(
        'jellyfin:request',
        async (_event, { url, method = 'GET', headers = {}, body }) => {
          const cacheable = method.toUpperCase() === 'GET';
          const metadataPath = cacheable
            ? cacheFile(
                'metadata',
                `${url}:${headers.Authorization || headers.authorization || ''}`,
                'json',
              )
            : null;
          try {
            const options = { method, headers };
            if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
              options.body = body;
            }
            const res = await fetch(url, options);
            const text = await res.text();
            let data;
            try {
              data = JSON.parse(text);
            } catch {
              data = text;
            }
            if (cacheable && res.ok) {
              void writeCachedJson(metadataPath, {
                ok: true,
                status: res.status,
                data,
              });
            } else if (cacheable && res.status >= 500) {
              const cached = await readCachedJson(metadataPath);
              if (cached) return { ...cached, fromCache: true };
            }
            return { ok: res.ok, status: res.status, data };
          } catch (err) {
            if (cacheable) {
              const cached = await readCachedJson(metadataPath);
              if (cached) return { ...cached, fromCache: true };
            }
            return { ok: false, status: 0, data: null, error: err.message };
          }
        },
      );

      ipcMain.handle(
        'jellyfin:download',
        async (event, { items = [], headers = {} }) => {
          if (!Array.isArray(items) || items.length === 0) {
            return { ok: false, error: 'There are no tracks to download.' };
          }
          const parent = BrowserWindow.fromWebContents(event.sender);
          const safeName = (value) =>
            Array.from(String(value || 'track'), (character) =>
              /[<>:"/\\|?*]/.test(character) || character.charCodeAt(0) < 32
                ? '_'
                : character,
            )
              .join('')
              .replace(/[. ]+$/g, '') || 'track';
          try {
            if (items.length === 1) {
              const item = items[0];
              const extension = safeName(item.extension || 'mp3').replace(
                /^\./,
                '',
              );
              const result = await dialog.showSaveDialog(parent, {
                title: 'Download track',
                defaultPath: `${safeName(item.name)}.${extension}`,
              });
              if (result.canceled || !result.filePath)
                return { canceled: true };
              const response = await fetch(item.url, { headers });
              if (!response.ok)
                throw new Error(`Download failed (${response.status}).`);
              await fs.writeFile(
                result.filePath,
                Buffer.from(await response.arrayBuffer()),
              );
              return { ok: true, count: 1 };
            }

            const result = await dialog.showOpenDialog(parent, {
              title: 'Choose a folder for album tracks',
              properties: ['openDirectory', 'createDirectory'],
            });
            if (result.canceled || !result.filePaths[0])
              return { canceled: true };
            const directory = result.filePaths[0];
            const usedNames = new Map();
            for (const item of items) {
              const extension = safeName(item.extension || 'mp3').replace(
                /^\./,
                '',
              );
              const response = await fetch(item.url, { headers });
              if (!response.ok)
                throw new Error(
                  `Download failed for ${item.name} (${response.status}).`,
                );
              const baseName = safeName(item.name);
              const duplicateCount = (usedNames.get(baseName) || 0) + 1;
              usedNames.set(baseName, duplicateCount);
              const uniqueName =
                duplicateCount === 1
                  ? baseName
                  : `${baseName} (${duplicateCount})`;
              const target = path.join(directory, `${uniqueName}.${extension}`);
              await fs.writeFile(
                target,
                Buffer.from(await response.arrayBuffer()),
              );
            }
            return { ok: true, count: items.length };
          } catch (error) {
            return { ok: false, error: error.message || 'Download failed.' };
          }
        },
      );

      createWindow();
      createTray();

      app.on('activate', () => {
        showMainWindow();
      });
    });

    app.on('before-quit', () => {
      if (tray) {
        tray.destroy();
        tray = null;
        trayImage = null;
      }
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') app.quit();
    });
  }
}
