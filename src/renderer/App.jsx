import { useEffect, useRef, useState } from 'react';
import LoginScreen from './components/LoginScreen';
import Sidebar from './components/Sidebar';
import AlbumGrid from './components/AlbumGrid';
import AlbumView from './components/AlbumView';
import HomeView from './components/HomeView';
import Player from './components/Player';
import FullscreenPlayer from './components/FullscreenPlayer';
import TitleBar from './components/TitleBar';
import Icon from './components/Icon';
import ContextMenu from './components/ContextMenu';
import PlaylistDialog from './components/PlaylistDialog';
import PlaylistEditDialog from './components/PlaylistEditDialog';
import QueuePanel from './components/QueuePanel';
import SettingsPage from './components/SettingsPage';
import { TrackSkeletonList } from './components/Skeletons';
import {
  getAlbums,
  getImageUrl,
  getStreamUrl,
  getAllTracks,
  getRecentAlbums,
  getRecentlyPlayed,
  getFavoriteAlbums,
  getFavoriteTracks,
  getPlaylists,
  getPlaylistItems,
  getAlbumTracks,
  setFavorite,
  createPlaylist,
  updatePlaylist,
  removeFromPlaylist,
  addToPlaylist,
  deleteLibraryItem,
  downloadItems,
  getArtists,
  getArtistAlbums,
  getInstantMix,
  formatDuration,
} from './jellyfin';

function readPreference(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export default function App() {
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('home');
  const [albums, setAlbums] = useState([]);
  const [recentAdded, setRecentAdded] = useState([]);
  const [recentPlayed, setRecentPlayed] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [favoriteSongs, setFavoriteSongs] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);
  const [playlistTracks, setPlaylistTracks] = useState([]);
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const [playlistEditor, setPlaylistEditor] = useState(null);
  const [favoriteOverrides, setFavoriteOverrides] = useState({});
  const [contextMenu, setContextMenu] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [playlistTarget, setPlaylistTarget] = useState(null);
  const [toast, setToast] = useState('');
  const [allSongs, setAllSongs] = useState([]);
  const [artists, setArtists] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artistAlbums, setArtistAlbums] = useState([]);
  const [artistLoading, setArtistLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [libraryRefreshKey, setLibraryRefreshKey] = useState(0);
  const [appearanceMode, setAppearanceMode] = useState(() =>
    ['system', 'light', 'dark'].includes(
      readPreference('monoform_appearance', 'system'),
    )
      ? readPreference('monoform_appearance', 'system')
      : 'system',
  );
  const [accentColor, setAccentColor] = useState(() =>
    /^#[\da-f]{6}$/i.test(readPreference('monoform_accent', '#282824'))
      ? readPreference('monoform_accent', '#282824')
      : '#282824',
  );
  const [audioBitRate, setAudioBitRate] = useState(() =>
    [96000, 192000, 320000].includes(
      Number(readPreference('monoform_audio_bitrate', 192000)),
    )
      ? Number(readPreference('monoform_audio_bitrate', 192000))
      : 192000,
  );
  const [crossfadeSeconds, setCrossfadeSeconds] = useState(() =>
    Math.min(
      12,
      Math.max(0, Number(readPreference('monoform_crossfade', 0)) || 0),
    ),
  );
  const [gaplessPlayback, setGaplessPlayback] = useState(() =>
    readPreference('monoform_gapless', false),
  );
  const [playbackRate, setPlaybackRate] = useState(() =>
    [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].includes(
      Number(readPreference('monoform_playback_rate', 1)),
    )
      ? Number(readPreference('monoform_playback_rate', 1))
      : 1,
  );
  const [minimizeToTray, setMinimizeToTray] = useState(
    () => readPreference('monoform_minimize_to_tray', true) !== false,
  );
  const [search, setSearch] = useState('');
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState('');

  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [queueLabel, setQueueLabel] = useState('Playback queue');
  const [queueOpen, setQueueOpen] = useState(false);
  const [radioLoadingId, setRadioLoadingId] = useState(null);
  const [playKey, setPlayKey] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [fullscreen, setFullscreen] = useState(false);

  const audioRef = useRef(null);
  const standbyAudioRef = useRef(null);
  const activeAudioRef = useRef(null);
  const preloadedTrackRef = useRef(null);
  const plannedNextRef = useRef(null);
  const promotedTrackRef = useRef(null);
  const loadedTrackRef = useRef(null);
  const loadedPlayKeyRef = useRef(-1);
  const crossfadeFrameRef = useRef(null);
  const playbackOptionsRef = useRef({ shuffle: false, repeatMode: 'off' });
  const playbackActionsRef = useRef({});

  const getActiveAudio = () => activeAudioRef.current || audioRef.current;
  const getStandbyAudio = () =>
    getActiveAudio() === audioRef.current
      ? standbyAudioRef.current
      : audioRef.current;

  function chooseNextIndex(fromIndex, options = playbackOptionsRef.current) {
    if (!queue.length || fromIndex < 0) return fromIndex;
    if (options.shuffle && queue.length > 1) {
      let nextIndex = fromIndex;
      while (nextIndex === fromIndex)
        nextIndex = Math.floor(Math.random() * queue.length);
      return nextIndex;
    }
    if (fromIndex < queue.length - 1) return fromIndex + 1;
    return options.repeatMode === 'all' ? 0 : fromIndex;
  }

  function getNextPlan() {
    if (
      plannedNextRef.current?.fromIndex === queueIndex &&
      plannedNextRef.current?.fromId === currentTrack?.Id
    ) {
      return plannedNextRef.current;
    }
    const index = chooseNextIndex(queueIndex);
    if (index === queueIndex || !queue[index]) return null;
    const plan = {
      fromIndex: queueIndex,
      fromId: currentTrack?.Id,
      index,
      track: queue[index],
    };
    plannedNextRef.current = plan;
    return plan;
  }

  function cancelCrossfade(resetAudio = false) {
    if (crossfadeFrameRef.current !== null) {
      cancelAnimationFrame(crossfadeFrameRef.current);
      crossfadeFrameRef.current = null;
    }
    const active = getActiveAudio();
    const standby = getStandbyAudio();
    if (active) active.volume = 1;
    if (resetAudio && standby) {
      standby.pause();
      standby.volume = 1;
    }
  }

  function promotePreloaded(plan, startPlayback = true) {
    const preloaded = preloadedTrackRef.current;
    if (!preloaded?.ready || preloaded.track.Id !== plan?.track?.Id)
      return false;
    const previousAudio = getActiveAudio();
    const nextAudio = preloaded.audio;
    cancelCrossfade();
    if (previousAudio && previousAudio !== nextAudio) {
      previousAudio.pause();
      previousAudio.volume = 1;
    }
    nextAudio.volume = 1;
    activeAudioRef.current = nextAudio;
    preloadedTrackRef.current = null;
    plannedNextRef.current = null;
    promotedTrackRef.current = plan.track.Id;
    if (startPlayback) nextAudio.play().catch(() => {});
    setCurrentTime(nextAudio.currentTime || 0);
    setDuration(Number.isFinite(nextAudio.duration) ? nextAudio.duration : 0);
    setIsPlaying(startPlayback);
    setQueueIndex(plan.index);
    return true;
  }

  function beginCrossfade(audio) {
    const plan = getNextPlan();
    const preloaded = preloadedTrackRef.current;
    const remaining = audio.duration - audio.currentTime;
    if (
      !plan ||
      !preloaded?.ready ||
      preloaded.track.Id !== plan.track.Id ||
      crossfadeFrameRef.current !== null ||
      remaining <= 0
    )
      return;

    const nextAudio = preloaded.audio;
    const fadeDuration = Math.min(crossfadeSeconds, remaining);
    if (fadeDuration <= 0) return;
    nextAudio.currentTime = 0;
    nextAudio.volume = 0;
    nextAudio.play().catch(() => {
      cancelCrossfade(true);
      preloadedTrackRef.current = null;
    });
    let startedAt = performance.now();
    let pausedAt = null;
    const animate = (now) => {
      if (getActiveAudio() !== audio) {
        cancelCrossfade();
        return;
      }
      if (audio.paused) {
        pausedAt ??= now;
        nextAudio.pause();
        crossfadeFrameRef.current = requestAnimationFrame(animate);
        return;
      }
      if (pausedAt !== null) {
        startedAt += now - pausedAt;
        pausedAt = null;
      }
      if (nextAudio.paused) nextAudio.play().catch(() => {});
      const progress = Math.min(1, (now - startedAt) / (fadeDuration * 1000));
      audio.volume = 1 - progress;
      nextAudio.volume = progress;
      if (progress >= 1) {
        crossfadeFrameRef.current = null;
        activeAudioRef.current = nextAudio;
        audio.pause();
        audio.volume = 1;
        preloadedTrackRef.current = null;
        plannedNextRef.current = null;
        promotedTrackRef.current = plan.track.Id;
        setIsPlaying(true);
        setCurrentTime(nextAudio.currentTime || 0);
        setDuration(
          Number.isFinite(nextAudio.duration) ? nextAudio.duration : 0,
        );
        setQueueIndex(plan.index);
        return;
      }
      crossfadeFrameRef.current = requestAnimationFrame(animate);
    };
    crossfadeFrameRef.current = requestAnimationFrame(animate);
  }

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const mode =
        appearanceMode === 'system'
          ? media?.matches
            ? 'dark'
            : 'light'
          : appearanceMode;
      document.documentElement.dataset.theme = mode;
      document.documentElement.style.setProperty(
        '--theme-accent',
        /^#[\da-f]{6}$/i.test(accentColor) ? accentColor : '#282824',
      );
    };
    applyTheme();
    media?.addEventListener?.('change', applyTheme);
    return () => media?.removeEventListener?.('change', applyTheme);
  }, [appearanceMode, accentColor]);

  useEffect(() => {
    localStorage.setItem('monoform_appearance', JSON.stringify(appearanceMode));
    localStorage.setItem('monoform_accent', JSON.stringify(accentColor));
    localStorage.setItem(
      'monoform_audio_bitrate',
      JSON.stringify(audioBitRate),
    );
    localStorage.setItem(
      'monoform_crossfade',
      JSON.stringify(crossfadeSeconds),
    );
    localStorage.setItem('monoform_gapless', JSON.stringify(gaplessPlayback));
    localStorage.setItem(
      'monoform_playback_rate',
      JSON.stringify(playbackRate),
    );
  }, [
    appearanceMode,
    accentColor,
    audioBitRate,
    crossfadeSeconds,
    gaplessPlayback,
    playbackRate,
  ]);

  useEffect(() => {
    localStorage.setItem(
      'monoform_minimize_to_tray',
      JSON.stringify(minimizeToTray),
    );
    window.api?.window?.setMinimizeToTray?.(minimizeToTray);
  }, [minimizeToTray]);

  useEffect(() => {
    activeAudioRef.current = audioRef.current;
  }, []);

  // Session restore
  useEffect(() => {
    const saved = localStorage.getItem('jf_session');
    if (saved) {
      try {
        const restored = JSON.parse(saved);
        if (restored?.host && restored?.token && restored?.userId) {
          setSession(restored);
        } else {
          localStorage.removeItem('jf_session');
        }
      } catch {
        localStorage.removeItem('jf_session');
      }
    }
  }, []);

  // Load everything once logged in
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setLibraryLoading(true);
    setLibraryError('');
    (async () => {
      try {
        const [al, ra, rp, fav, favSongs, songs, ar, lists] = await Promise.all(
          [
            getAlbums(session.host, session.token, session.userId),
            getRecentAlbums(session.host, session.token, session.userId),
            getRecentlyPlayed(session.host, session.token, session.userId),
            getFavoriteAlbums(session.host, session.token, session.userId),
            getFavoriteTracks(session.host, session.token, session.userId),
            getAllTracks(session.host, session.token, session.userId),
            getArtists(session.host, session.token, session.userId),
            getPlaylists(session.host, session.token, session.userId),
          ],
        );
        if (cancelled) return;
        setAlbums(al);
        setRecentAdded(ra);
        setRecentPlayed(rp);
        setFavorites(fav);
        setFavoriteSongs(favSongs);
        setAllSongs(songs);
        setArtists(ar);
        setPlaylists(lists);
      } catch (err) {
        console.error(err);
        if (!cancelled)
          setLibraryError(err.message || 'Could not load your library.');
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session, libraryRefreshKey]);

  useEffect(() => {
    if (!session || !selectedPlaylist) {
      setPlaylistTracks([]);
      return;
    }
    let cancelled = false;
    setPlaylistLoading(true);
    getPlaylistItems(
      session.host,
      session.token,
      session.userId,
      selectedPlaylist.Id,
    )
      .then((items) => {
        if (!cancelled) setPlaylistTracks(items);
      })
      .catch((error) => {
        if (!cancelled)
          setToast(error.message || 'Could not load this playlist.');
      })
      .finally(() => {
        if (!cancelled) setPlaylistLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session, selectedPlaylist]);

  useEffect(() => {
    if (!session || !selectedArtist) return;
    let cancelled = false;
    setArtistAlbums([]);
    setArtistLoading(true);
    getArtistAlbums(
      session.host,
      session.token,
      session.userId,
      selectedArtist.Id,
    )
      .then((items) => {
        if (!cancelled) setArtistAlbums(items);
      })
      .catch((error) => {
        if (!cancelled)
          setLibraryError(error.message || 'Could not load artist albums.');
      })
      .finally(() => {
        if (!cancelled) setArtistLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session, selectedArtist]);

  const currentTrack = queueIndex >= 0 ? queue[queueIndex] : null;
  const streamUrl =
    session && currentTrack
      ? getStreamUrl(
          session.host,
          session.token,
          session.userId,
          currentTrack.Id,
          0,
          audioBitRate,
          currentTrack.DateModified || '',
        )
      : null;
  const coverUrl =
    session && currentTrack
      ? getImageUrl(
          session.host,
          currentTrack.AlbumId || currentTrack.Id,
          session.token,
          currentTrack.AlbumPrimaryImageTag ||
            currentTrack.ImageTags?.Primary ||
            currentTrack.PrimaryImageTag,
        )
      : null;

  // Audio event handlers
  useEffect(() => {
    playbackOptionsRef.current = {
      shuffle,
      repeatMode,
      gaplessPlayback,
      crossfadeSeconds,
    };
  }, [shuffle, repeatMode, gaplessPlayback, crossfadeSeconds]);

  useEffect(() => {
    cancelCrossfade(true);
    plannedNextRef.current = null;
  }, [shuffle, repeatMode]);

  useEffect(() => {
    const audio = getActiveAudio();
    if (!audio || !streamUrl) return;
    const wasPromoted =
      promotedTrackRef.current === currentTrack?.Id && audio.src === streamUrl;
    if (wasPromoted) {
      promotedTrackRef.current = null;
      loadedTrackRef.current = currentTrack?.Id;
      loadedPlayKeyRef.current = playKey;
      return;
    }
    if (
      loadedTrackRef.current === currentTrack?.Id &&
      loadedPlayKeyRef.current === playKey
    )
      return;
    cancelCrossfade(true);
    const standby = getStandbyAudio();
    if (standby) {
      standby.pause();
      standby.removeAttribute('src');
      standby.load();
    }
    preloadedTrackRef.current = null;
    plannedNextRef.current = null;
    audio.pause();
    audio.volume = 1;
    audio.playbackRate = playbackRate;
    audio.src = streamUrl;
    audio.load();
    loadedTrackRef.current = currentTrack?.Id;
    loadedPlayKeyRef.current = playKey;
    setCurrentTime(0);
    setDuration(0);
    audio.play().catch((e) => console.warn('play failed', e));
  }, [streamUrl, playKey, playbackRate]);

  useEffect(() => {
    const plan = getNextPlan();
    const standby = getStandbyAudio();
    if (!standby) return undefined;
    if (!plan || (!gaplessPlayback && !crossfadeSeconds)) {
      standby.pause();
      standby.removeAttribute('src');
      standby.load();
      preloadedTrackRef.current = null;
      return undefined;
    }

    const url = getStreamUrl(
      session.host,
      session.token,
      session.userId,
      plan.track.Id,
      0,
      audioBitRate,
      plan.track.DateModified || '',
    );
    const existing = preloadedTrackRef.current;
    const samePreload =
      existing?.track.Id === plan.track.Id &&
      existing.audio === standby &&
      existing.url === url;
    if (samePreload && existing.ready) return undefined;

    if (!samePreload) {
      standby.pause();
      standby.volume = 1;
      standby.playbackRate = playbackRate;
      standby.src = url;
      standby.preload = 'auto';
      preloadedTrackRef.current = {
        ...plan,
        audio: standby,
        url,
        ready: false,
      };
      standby.load();
    }
    const markReady = () => {
      if (preloadedTrackRef.current?.audio === standby) {
        preloadedTrackRef.current.ready = true;
      }
    };
    standby.addEventListener('canplay', markReady);
    if (standby.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) markReady();
    return () => standby.removeEventListener('canplay', markReady);
  }, [
    streamUrl,
    queue,
    queueIndex,
    gaplessPlayback,
    crossfadeSeconds,
    shuffle,
    repeatMode,
    audioBitRate,
    playbackRate,
  ]);

  useEffect(() => {
    const audios = [audioRef.current, standbyAudioRef.current].filter(Boolean);
    if (!activeAudioRef.current) activeAudioRef.current = audioRef.current;
    const cleanups = audios.map((audio) => {
      const onTime = () => {
        if (audio !== getActiveAudio()) return;
        setCurrentTime(audio.currentTime || 0);
        if (
          playbackOptionsRef.current.crossfadeSeconds > 0 &&
          Number.isFinite(audio.duration) &&
          audio.duration - audio.currentTime <=
            playbackOptionsRef.current.crossfadeSeconds
        ) {
          beginCrossfade(audio);
        }
      };
      const onMeta = () => {
        if (audio === getActiveAudio()) {
          setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
        }
      };
      const onPlay = () => {
        if (audio === getActiveAudio()) setIsPlaying(true);
      };
      const onPause = () => {
        if (audio === getActiveAudio()) setIsPlaying(false);
      };
      const onEnd = () => {
        if (audio !== getActiveAudio()) return;
        const options = playbackOptionsRef.current;
        if (options.repeatMode === 'one') {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return;
        }
        const plan = getNextPlan();
        if (plan && options.gaplessPlayback && promotePreloaded(plan)) return;
        const nextIndex = chooseNextIndex(queueIndex, options);
        if (nextIndex === queueIndex && options.repeatMode === 'all') {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        } else {
          setQueueIndex(nextIndex);
        }
      };
      audio.volume = 1;
      audio.playbackRate = playbackRate;
      audio.addEventListener('timeupdate', onTime);
      audio.addEventListener('loadedmetadata', onMeta);
      audio.addEventListener('play', onPlay);
      audio.addEventListener('pause', onPause);
      audio.addEventListener('ended', onEnd);
      return () => {
        audio.removeEventListener('timeupdate', onTime);
        audio.removeEventListener('loadedmetadata', onMeta);
        audio.removeEventListener('play', onPlay);
        audio.removeEventListener('pause', onPause);
        audio.removeEventListener('ended', onEnd);
      };
    });
    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [
    queue,
    queueIndex,
    shuffle,
    repeatMode,
    crossfadeSeconds,
    gaplessPlayback,
    playbackRate,
  ]);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return undefined;

    const actions = {
      play: () =>
        getActiveAudio()
          ?.play()
          .catch(() => {}),
      pause: () => getActiveAudio()?.pause(),
      previoustrack: () => playbackActionsRef.current.prev?.(),
      nexttrack: () => playbackActionsRef.current.next?.(),
      seekbackward: (event) => {
        const audio = getActiveAudio();
        if (audio)
          playbackActionsRef.current.handleSeek?.(
            Math.max(0, audio.currentTime - (event.seekOffset || 10)),
          );
      },
      seekforward: (event) => {
        const audio = getActiveAudio();
        if (audio)
          playbackActionsRef.current.handleSeek?.(
            Math.min(
              Number.isFinite(audio.duration) ? audio.duration : Infinity,
              audio.currentTime + (event.seekOffset || 10),
            ),
          );
      },
      seekto: (event) => {
        if (Number.isFinite(event.seekTime))
          playbackActionsRef.current.handleSeek?.(event.seekTime);
      },
    };

    for (const [action, handler] of Object.entries(actions)) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Some Chromium builds do not expose every media session action.
      }
    }

    return () => {
      for (const action of Object.keys(actions)) {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore actions unsupported by this Chromium build.
        }
      }
    };
  }, []);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    if (!mediaSession) return;

    if (currentTrack) {
      if (window.MediaMetadata) {
        mediaSession.metadata = new window.MediaMetadata({
          title: currentTrack.Name || 'Monoform',
          artist: currentTrack.Artists?.join(', ') || 'Unknown artist',
          album: currentTrack.Album || '',
          artwork: coverUrl
            ? [{ src: coverUrl, sizes: '512x512', type: 'image/jpeg' }]
            : [],
        });
      }
      mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } else {
      mediaSession.metadata = null;
      mediaSession.playbackState = 'none';
    }
  }, [currentTrack, coverUrl, isPlaying]);

  useEffect(() => {
    const mediaSession = navigator.mediaSession;
    const audio = getActiveAudio();
    if (!mediaSession || !audio || !duration || !Number.isFinite(duration))
      return;
    try {
      mediaSession.setPositionState({
        duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(currentTime, duration),
      });
    } catch {
      // Position reporting is optional on older Chromium builds.
    }
  }, [currentTime, duration]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setContextMenu(null);
    };
    const closeOnOutsidePointer = (event) => {
      if (!event.target.closest?.('.context-menu')) setContextMenu(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
    };
  }, [contextMenu]);

  useEffect(() => {
    const onShortcut = (event) => {
      const key = event.key.toLowerCase();
      const target = event.target;
      if (
        event.repeat &&
        (event.code === 'Space' || ['q', 'f', 'n', 'p'].includes(key))
      ) {
        return;
      }
      const isTextEntry =
        target instanceof HTMLElement &&
        (target.matches('input, textarea, select') || target.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        document.querySelector('.library-search input')?.focus();
        return;
      }

      if (event.key === 'Escape') {
        if (
          target instanceof HTMLElement &&
          target.matches('.library-search input')
        ) {
          target.blur();
        } else if (queueOpen) {
          setQueueOpen(false);
        } else if (fullscreen) {
          setFullscreen(false);
        } else {
          setContextMenu(null);
        }
        return;
      }

      if (
        isTextEntry ||
        (target instanceof HTMLElement && target.closest('button, a')) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (event.code === 'Space' && currentTrack) {
        event.preventDefault();
        playbackActionsRef.current.togglePlay?.();
      } else if (key === 'q') {
        setQueueOpen((open) => !open);
      } else if (key === 'f' && currentTrack) {
        setFullscreen((open) => !open);
      } else if (key === 'n' && currentTrack) {
        playbackActionsRef.current.next?.();
      } else if (key === 'p' && currentTrack) {
        playbackActionsRef.current.prev?.();
      } else if (event.key === 'ArrowRight' && currentTrack) {
        event.preventDefault();
        if (event.shiftKey) playbackActionsRef.current.next?.();
        else
          playbackActionsRef.current.handleSeek?.(
            Math.min(getActiveAudio()?.duration || Infinity, currentTime + 5),
          );
      } else if (event.key === 'ArrowLeft' && currentTrack) {
        event.preventDefault();
        if (event.shiftKey) playbackActionsRef.current.prev?.();
        else
          playbackActionsRef.current.handleSeek?.(Math.max(0, currentTime - 5));
      }
    };

    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [currentTrack, currentTime, queueOpen, fullscreen]);

  const metaDuration = currentTrack?.RunTimeTicks
    ? currentTrack.RunTimeTicks / 10_000_000
    : 0;
  const totalDuration = metaDuration || duration;
  const displayTime = currentTime;

  function handleLogin(s) {
    localStorage.setItem('jf_session', JSON.stringify(s));
    setSession(s);
  }

  function handleLogout() {
    cancelCrossfade(true);
    getActiveAudio()?.pause();
    getStandbyAudio()?.pause();
    activeAudioRef.current = null;
    preloadedTrackRef.current = null;
    plannedNextRef.current = null;
    localStorage.removeItem('jf_session');
    setSession(null);
    setQueue([]);
    setQueueIndex(-1);
    setQueueOpen(false);
    setFullscreen(false);
    setSelectedAlbum(null);
    setSearch('');
    setSelectedPlaylist(null);
    setPlaylists([]);
    setContextMenu(null);
    setPlaylistTarget(null);
  }

  const query = search.trim().toLocaleLowerCase();
  const matches = (value) =>
    !query || value?.toLocaleLowerCase().includes(query);
  const visibleAlbums = albums.filter((album) =>
    matches(
      `${album.Name} ${album.AlbumArtist || album.Artists?.join(' ') || ''}`,
    ),
  );
  const visibleRecentAdded = recentAdded.filter((album) =>
    matches(
      `${album.Name} ${album.AlbumArtist || album.Artists?.join(' ') || ''}`,
    ),
  );
  const visibleRecentPlayed = recentPlayed.filter((track) =>
    matches(`${track.Name} ${track.Artists?.join(' ') || ''}`),
  );
  const visibleSongs = allSongs.filter((track) =>
    matches(
      `${track.Name} ${track.Artists?.join(' ') || ''} ${track.Album || ''}`,
    ),
  );
  const visibleArtists = artists.filter((artist) => matches(artist.Name));
  const visibleFavorites = favorites.filter((album) =>
    matches(
      `${album.Name} ${album.AlbumArtist || album.Artists?.join(' ') || ''}`,
    ),
  );
  const visibleFavoriteSongs = favoriteSongs.filter((track) =>
    matches(
      `${track.Name} ${track.Artists?.join(' ') || ''} ${track.Album || ''}`,
    ),
  );
  const visiblePlaylists = playlists.filter((playlist) =>
    matches(playlist.Name),
  );
  const listeningHours = (
    allSongs.reduce(
      (total, track) => total + (track.RunTimeTicks || 0) / 10_000_000,
      0,
    ) / 3600
  ).toFixed(1);

  function playFromQueue(tracks, index, label = 'Playback queue') {
    setQueue(tracks);
    setQueueIndex(index);
    setQueueLabel(label);
    setPlayKey((k) => k + 1);
  }

  function queueTracks(tracks, playNext = false) {
    if (!tracks?.length) return;
    if (!queue.length || !currentTrack) {
      playFromQueue([...queue, ...tracks], 0);
      return;
    }

    const wasEnded = Boolean(getActiveAudio()?.ended);
    if (playNext) {
      const nextQueue = [...queue];
      nextQueue.splice(queueIndex + 1, 0, ...tracks);
      setQueue(nextQueue);
    } else {
      setQueue((current) => [...current, ...tracks]);
    }
    if (wasEnded) {
      setQueueIndex(queueIndex + 1);
      setPlayKey((key) => key + 1);
    }
  }

  function moveQueueTrack(from, to) {
    if (
      from < 0 ||
      to < 0 ||
      from >= queue.length ||
      to >= queue.length ||
      from === to
    ) {
      return;
    }

    const nextQueue = [...queue];
    const [track] = nextQueue.splice(from, 1);
    nextQueue.splice(to, 0, track);
    setQueue(nextQueue);
    setQueueIndex((index) => {
      if (index === from) return to;
      if (from < index && to >= index) return index - 1;
      if (from > index && to <= index) return index + 1;
      return index;
    });
  }

  function removeQueueTrack(index) {
    if (index < 0 || index >= queue.length) return;
    const nextQueue = [...queue];
    nextQueue.splice(index, 1);
    setQueue(nextQueue);

    if (index < queueIndex) {
      setQueueIndex(queueIndex - 1);
    } else if (index === queueIndex) {
      cancelCrossfade(true);
      getActiveAudio()?.pause();
      getStandbyAudio()?.pause();
      preloadedTrackRef.current = null;
      plannedNextRef.current = null;
      if (nextQueue.length) {
        setQueueIndex(Math.min(index, nextQueue.length - 1));
        setPlayKey((key) => key + 1);
      } else {
        setQueueIndex(-1);
        setCurrentTime(0);
        setDuration(0);
      }
    }

    if (!nextQueue.length) setQueueLabel('Playback queue');
  }

  function clearQueue() {
    cancelCrossfade(true);
    getActiveAudio()?.pause();
    getStandbyAudio()?.pause();
    preloadedTrackRef.current = null;
    plannedNextRef.current = null;
    setQueue([]);
    setQueueIndex(-1);
    setQueueLabel('Playback queue');
    setCurrentTime(0);
    setDuration(0);
    setToast('Queue cleared');
  }

  function isFavorite(item) {
    if (Object.hasOwn(favoriteOverrides, item?.Id)) {
      return favoriteOverrides[item.Id];
    }
    return Boolean(
      item?.UserData?.IsFavorite ||
      item?.IsFavorite ||
      favoriteSongs.some((song) => song.Id === item?.Id) ||
      favorites.some((album) => album.Id === item?.Id),
    );
  }

  async function refreshPlaylists() {
    const lists = await getPlaylists(
      session.host,
      session.token,
      session.userId,
    );
    setPlaylists(lists);
    return lists;
  }

  async function playAlbum(album) {
    try {
      const tracks = await getAlbumTracks(
        session.host,
        session.token,
        session.userId,
        album.Id,
      );
      if (tracks.length) playFromQueue(tracks, 0);
      else setToast('This album has no playable tracks.');
    } catch (error) {
      setToast(error.message || 'Could not play this album.');
    }
  }

  async function startRadio(seed, label = 'Radio') {
    if (!seed?.Id || radioLoadingId) return;
    setRadioLoadingId(seed.Id);
    try {
      const tracks = await getInstantMix(
        session.host,
        session.token,
        session.userId,
        seed.Id,
      );
      if (!tracks.length) {
        setToast(`Jellyfin returned no tracks for ${seed.Name}.`);
        return;
      }
      playFromQueue(tracks, 0, `${label} · ${seed.Name}`);
      setQueueOpen(true);
      setToast(`${label} started · ${tracks.length} tracks`);
    } catch (error) {
      setToast(error.message || `Could not start ${label.toLowerCase()}.`);
    } finally {
      setRadioLoadingId(null);
    }
  }

  function openContextMenu(event, item, type) {
    event.preventDefault();
    const width = 226;
    const height =
      type === 'playlist' ? 170 : type === 'playlist-song' ? 382 : 328;
    setContextMenu({
      item,
      type,
      playlist: type === 'playlist-song' ? selectedPlaylist : null,
      x: Math.min(event.clientX + 8, window.innerWidth - width - 8),
      y: Math.min(event.clientY + 8, window.innerHeight - height - 8),
    });
  }

  async function toggleFavorite(item) {
    const favorite = !isFavorite(item);
    setFavoriteOverrides((current) => ({ ...current, [item.Id]: favorite }));
    try {
      await setFavorite(
        session.host,
        session.token,
        session.userId,
        item.Id,
        favorite,
      );
      setToast(favorite ? 'Added to favorites' : 'Removed from favorites');
      setSession((current) => ({ ...current }));
    } catch (error) {
      setFavoriteOverrides((current) => {
        const nextOverrides = { ...current };
        delete nextOverrides[item.Id];
        return nextOverrides;
      });
      setToast(error.message || 'Could not update favorites.');
    }
  }

  async function handleContextAction(action) {
    const target = contextMenu;
    if (!target) return;
    setContextMenu(null);
    if (action === 'playPlaylist') {
      try {
        const tracks = await getPlaylistItems(
          session.host,
          session.token,
          session.userId,
          target.item.Id,
        );
        if (!tracks.length) {
          setToast('This playlist has no tracks to play.');
          return;
        }
        playFromQueue(tracks, 0, target.item.Name);
        setToast(`Playing ${target.item.Name}`);
      } catch (error) {
        setToast(error.message || 'Could not play this playlist.');
      }
      return;
    }
    if (action === 'renamePlaylist') {
      setPlaylistEditor(target.item);
      return;
    }
    if (action === 'deletePlaylist') {
      setConfirmAction({ ...target, type: 'playlist' });
      return;
    }
    if (action === 'removeFromPlaylist') {
      setConfirmAction({
        item: target.item,
        playlist: target.playlist,
        type: 'playlist-track',
      });
      return;
    }
    if (action === 'favorite') {
      await toggleFavorite(target.item);
      return;
    }
    if (action === 'delete') {
      setConfirmAction(target);
      return;
    }
    if (action === 'radio') {
      await startRadio(target.item, 'Album radio');
      return;
    }
    if (action === 'queue' || action === 'playNext') {
      try {
        const tracks =
          target.type === 'album'
            ? await getAlbumTracks(
                session.host,
                session.token,
                session.userId,
                target.item.Id,
              )
            : [target.item];
        if (!tracks.length) {
          setToast('This album has no tracks to queue.');
          return;
        }
        queueTracks(tracks, action === 'playNext');
        setToast(
          action === 'playNext'
            ? `Playing next: ${tracks.length === 1 ? tracks[0].Name : target.item.Name}`
            : `Added ${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'} to queue`,
        );
      } catch (error) {
        setToast(error.message || 'Could not add this item to the queue.');
      }
      return;
    }
    if (action === 'download') {
      try {
        const items =
          target.type === 'album'
            ? await getAlbumTracks(
                session.host,
                session.token,
                session.userId,
                target.item.Id,
              )
            : [target.item];
        if (!items.length) {
          setToast('This album has no tracks to download.');
          return;
        }
        const result = await downloadItems(session.host, session.token, items);
        if (!result?.canceled)
          setToast(
            `Downloaded ${result.count} ${result.count === 1 ? 'track' : 'tracks'}`,
          );
      } catch (error) {
        setToast(error.message || 'Download failed.');
      }
      return;
    }
    if (action === 'playlist') {
      try {
        const items =
          target.type === 'album'
            ? await getAlbumTracks(
                session.host,
                session.token,
                session.userId,
                target.item.Id,
              )
            : [target.item];
        if (!items.length) {
          setToast('This album has no tracks to add.');
          return;
        }
        setPlaylistTarget({ ids: items.map((item) => item.Id) });
      } catch (error) {
        setToast(error.message || 'Could not load album tracks.');
      }
    }
  }

  async function confirmDelete() {
    if (!confirmAction) return;
    const { item, type, playlist } = confirmAction;
    try {
      if (type === 'playlist-track') {
        await removeFromPlaylist(
          session.host,
          session.token,
          playlist.Id,
          item.Id,
        );
        const tracks = await getPlaylistItems(
          session.host,
          session.token,
          session.userId,
          playlist.Id,
        );
        setPlaylistTracks(tracks);
        await refreshPlaylists();
        setConfirmAction(null);
        setToast(`Removed ${item.Name} from ${playlist.Name}`);
        return;
      }
      await deleteLibraryItem(session.host, session.token, item.Id);
      if (type === 'playlist') {
        await refreshPlaylists();
        if (selectedPlaylist?.Id === item.Id) {
          setSelectedPlaylist(null);
          setPlaylistTracks([]);
        }
        setConfirmAction(null);
        setToast(`${item.Name} playlist deleted`);
        return;
      }
      if (type === 'album' && selectedAlbum?.Id === item.Id)
        setSelectedAlbum(null);
      if (
        (type === 'song' && currentTrack?.Id === item.Id) ||
        (type === 'album' && currentTrack?.AlbumId === item.Id)
      ) {
        getActiveAudio()?.pause();
        setQueue([]);
        setQueueIndex(-1);
      }
      setConfirmAction(null);
      setToast(`${item.Name} deleted from the server`);
      setSession((current) => ({ ...current }));
    } catch (error) {
      setConfirmAction(null);
      setToast(error.message || 'Could not delete this item.');
    }
  }

  async function addTargetToPlaylist(playlist) {
    if (!playlistTarget) return;
    await addToPlaylist(
      session.host,
      session.token,
      session.userId,
      playlist.Id,
      playlistTarget.ids,
    );
    await refreshPlaylists();
    if (selectedPlaylist?.Id === playlist.Id) {
      const tracks = await getPlaylistItems(
        session.host,
        session.token,
        session.userId,
        playlist.Id,
      );
      setPlaylistTracks(tracks);
    }
    setPlaylistTarget(null);
    setToast('Added to playlist');
  }

  async function savePlaylistName(name) {
    if (!playlistEditor) return;
    const playlist = playlistEditor;
    await updatePlaylist(session.host, session.token, playlist.Id, name);
    const lists = await refreshPlaylists();
    const updated = lists.find((item) => item.Id === playlist.Id) || {
      ...playlist,
      Name: name,
    };
    if (selectedPlaylist?.Id === playlist.Id) setSelectedPlaylist(updated);
    setPlaylistEditor(null);
    setToast('Playlist renamed');
  }

  async function createTargetPlaylist(name) {
    if (!playlistTarget) return;
    await createPlaylist(
      session.host,
      session.token,
      session.userId,
      name,
      playlistTarget.ids,
    );
    await refreshPlaylists();
    setPlaylistTarget(null);
    setToast('Playlist created');
  }

  function togglePlay() {
    const a = getActiveAudio();
    if (!a) return;
    const fadingTrack = preloadedTrackRef.current?.audio;
    if (a.paused) {
      a.play().catch(() => {});
      if (crossfadeFrameRef.current !== null)
        fadingTrack?.play().catch(() => {});
    } else {
      a.pause();
      if (crossfadeFrameRef.current !== null) fadingTrack?.pause();
    }
  }

  function handleSeek(seconds) {
    const audio = getActiveAudio();
    if (!audio || !Number.isFinite(seconds)) return;
    cancelCrossfade(true);
    if (getStandbyAudio()) getStandbyAudio().currentTime = 0;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }

  const next = () => {
    const plan = getNextPlan();
    if (!plan) {
      if (repeatMode === 'all' && currentTrack) {
        handleSeek(0);
        getActiveAudio()
          ?.play()
          .catch(() => {});
      }
      return;
    }
    if (gaplessPlayback && promotePreloaded(plan)) return;
    cancelCrossfade(true);
    plannedNextRef.current = null;
    preloadedTrackRef.current = null;
    setQueueIndex(plan.index);
  };
  const prev = () => {
    const audio = getActiveAudio();
    if (audio && audio.currentTime > 3) {
      handleSeek(0);
      return;
    }
    cancelCrossfade(true);
    plannedNextRef.current = null;
    preloadedTrackRef.current = null;
    setQueueIndex((index) => Math.max(index - 1, 0));
  };

  playbackActionsRef.current = { togglePlay, handleSeek, next, prev };

  const albumInteractions = {
    onPlay: playAlbum,
    onContextMenu: openContextMenu,
  };

  if (!session) {
    return (
      <div className="app-shell login-shell">
        <TitleBar minimizeToTray={minimizeToTray} />
        <LoginScreen onLogin={handleLogin} />
      </div>
    );
  }

  const SongRow = ({ track, tracks, idx, showAlbum = false, playlist }) => {
    const isCurrent = currentTrack?.Id === track.Id;
    return (
      <div
        className={`track-row ${isCurrent ? 'playing' : ''}`}
        onClick={() => playFromQueue(tracks, idx)}
        onContextMenu={(event) =>
          openContextMenu(event, track, playlist ? 'playlist-song' : 'song')
        }
      >
        <div className="track-num">
          {isCurrent ? (
            <span className="playing-bars">
              <i />
              <i />
              <i />
            </span>
          ) : (
            idx + 1
          )}
        </div>
        <div className="track-name">{track.Name}</div>
        <div className="track-artist">
          {showAlbum
            ? track.Album || track.Artists?.join(', ') || '—'
            : track.Artists?.join(', ') || '—'}
        </div>
        <div className="track-duration">
          {formatDuration(track.RunTimeTicks)}
        </div>
        <div className="track-actions">
          <button
            className="track-play-btn"
            onClick={(event) => {
              event.stopPropagation();
              playFromQueue(tracks, idx);
            }}
            aria-label={`Play ${track.Name}`}
          >
            <Icon name="play" size={15} />
          </button>
          <button
            className={`track-favorite-btn ${isFavorite(track) ? 'is-favorite' : ''}`}
            onClick={(event) => {
              event.stopPropagation();
              toggleFavorite(track);
            }}
            aria-label={
              isFavorite(track) ? 'Remove from favorites' : 'Add to favorites'
            }
            title={
              isFavorite(track) ? 'Remove from favorites' : 'Add to favorites'
            }
          >
            <Icon name="heart" size={16} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="app-shell">
      <TitleBar minimizeToTray={minimizeToTray} />
      <audio ref={audioRef} preload="auto" />
      <audio ref={standbyAudioRef} preload="auto" />

      <div className="app-top">
        <Sidebar
          page={page}
          setPage={(p) => {
            setPage(p);
            setSearch('');
            setSelectedAlbum(null);
            setSelectedArtist(null);
            setSelectedPlaylist(null);
            setShowSettings(false);
          }}
          onLogout={handleLogout}
          onOpenSettings={() => {
            setSearch('');
            setSelectedAlbum(null);
            setSelectedArtist(null);
            setSelectedPlaylist(null);
            setShowSettings(true);
          }}
          userName={session.userName}
          settingsActive={showSettings}
        />

        <main className="main-content">
          <div className="content-toolbar">
            <div className="content-location">
              <span className="status-dot" />
              <span>
                {showSettings
                  ? 'Preferences'
                  : selectedAlbum
                    ? 'Album detail'
                    : page === 'home'
                      ? 'Overview'
                      : page}
              </span>
            </div>
            <label className="library-search">
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder="Search your library"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search your library"
              />
              <kbd>Ctrl K</kbd>
            </label>
          </div>
          {libraryError && (
            <div className="library-notice error" role="alert">
              <span>{libraryError}</span>
              <button onClick={() => setSession({ ...session })}>
                Try again
              </button>
            </div>
          )}
          {!showSettings && query && (
            <div className="search-results page-container">
              <div className="search-results-heading">
                <p className="eyebrow">Library search / Results</p>
                <h1>Matches for “{search.trim()}”</h1>
                <span>{visibleAlbums.length + visibleSongs.length} items</span>
              </div>
              {visibleAlbums.length > 0 && (
                <section className="search-section">
                  <div className="search-section-title">
                    <h2>Albums</h2>
                    <span>{visibleAlbums.length}</span>
                  </div>
                  <AlbumGrid
                    {...albumInteractions}
                    albums={visibleAlbums}
                    host={session.host}
                    token={session.token}
                    loading={libraryLoading}
                    onSelect={(album) => {
                      setSearch('');
                      setSelectedAlbum(album);
                    }}
                  />
                </section>
              )}
              {(visibleSongs.length > 0 ||
                (libraryLoading && !visibleAlbums.length)) && (
                <section className="search-section">
                  <div className="search-section-title">
                    <h2>
                      {libraryLoading ? 'Searching your library' : 'Tracks'}
                    </h2>
                    {!libraryLoading && <span>{visibleSongs.length}</span>}
                  </div>
                  {libraryLoading ? (
                    <TrackSkeletonList count={5} />
                  ) : (
                    <div className="track-list">
                      {visibleSongs.map((track, index) => (
                        <SongRow
                          key={track.Id}
                          track={track}
                          tracks={visibleSongs}
                          idx={index}
                          showAlbum
                        />
                      ))}
                    </div>
                  )}
                </section>
              )}
              {!libraryLoading &&
                !visibleAlbums.length &&
                !visibleSongs.length && (
                  <div className="empty">
                    No albums or tracks match this search.
                  </div>
                )}
            </div>
          )}
          {!showSettings && !query && page === 'home' && !selectedAlbum && (
            <HomeView
              {...albumInteractions}
              recent={visibleRecentAdded}
              allAlbums={visibleAlbums}
              stats={{
                albums: albums.length,
                tracks: allSongs.length,
                artists: artists.length,
                hours: listeningHours,
              }}
              host={session.host}
              token={session.token}
              onSelect={setSelectedAlbum}
              loading={libraryLoading}
            />
          )}

          {!showSettings && !query && page === 'albums' && !selectedAlbum && (
            <div className="page-container library-page">
              <h1 className="page-title">Your Library</h1>
              <AlbumGrid
                {...albumInteractions}
                albums={visibleAlbums}
                host={session.host}
                token={session.token}
                loading={libraryLoading}
                onSelect={setSelectedAlbum}
              />
            </div>
          )}

          {!showSettings && !query && selectedAlbum && (
            <>
              <AlbumView
                album={selectedAlbum}
                host={session.host}
                token={session.token}
                userId={session.userId}
                onPlay={playFromQueue}
                currentTrackId={currentTrack?.Id}
                onSelectAlbum={setSelectedAlbum}
                onContextMenu={openContextMenu}
                onToggleFavorite={toggleFavorite}
                isFavorite={isFavorite}
                onRadio={(album) => startRadio(album, 'Album radio')}
                radioLoading={radioLoadingId === selectedAlbum.Id}
              />
            </>
          )}

          {!showSettings &&
            !query &&
            page === 'artists' &&
            selectedArtist &&
            !selectedAlbum && (
              <>
                <button
                  className="back-btn artist-view-back"
                  onClick={() => setSelectedArtist(null)}
                >
                  <Icon name="arrow-left" size={14} /> All artists
                </button>
                <div className="page-container artist-albums-view">
                  <div className="artist-view-heading">
                    <div>
                      <p className="eyebrow">Artist</p>
                      <h1 className="page-title">{selectedArtist.Name}</h1>
                    </div>
                    <button
                      className="artist-radio-button"
                      onClick={() => startRadio(selectedArtist, 'Artist radio')}
                      disabled={radioLoadingId === selectedArtist.Id}
                    >
                      <Icon name="radio" size={15} />
                      {radioLoadingId === selectedArtist.Id
                        ? 'Building mix'
                        : 'Start artist radio'}
                    </button>
                  </div>
                  {artistLoading ? (
                    <AlbumGrid
                      {...albumInteractions}
                      albums={[]}
                      host={session.host}
                      token={session.token}
                      onSelect={setSelectedAlbum}
                      loading
                    />
                  ) : artistAlbums.length ? (
                    <AlbumGrid
                      {...albumInteractions}
                      albums={artistAlbums.filter((album) =>
                        matches(`${album.Name} ${album.AlbumArtist || ''}`),
                      )}
                      host={session.host}
                      token={session.token}
                      onSelect={setSelectedAlbum}
                    />
                  ) : (
                    <div className="empty">
                      No albums found for this artist.
                    </div>
                  )}
                </div>
              </>
            )}

          {!showSettings && !query && page === 'songs' && !selectedAlbum && (
            <div className="page-container library-page">
              <h1 className="page-title">All Songs</h1>
              {libraryLoading ? (
                <TrackSkeletonList count={8} />
              ) : (
                <div className="track-list">
                  {visibleSongs.map((t, i) => (
                    <SongRow
                      key={t.Id}
                      track={t}
                      tracks={visibleSongs}
                      idx={i}
                    />
                  ))}
                  {!visibleSongs.length && (
                    <div className="empty">No matching songs</div>
                  )}
                </div>
              )}
            </div>
          )}

          {!showSettings &&
            !query &&
            page === 'artists' &&
            !selectedArtist &&
            !selectedAlbum && (
              <>
                <div className="page-container">
                  <h1 className="page-title">Artists</h1>
                  {libraryLoading ? (
                    <AlbumGrid
                      {...albumInteractions}
                      albums={[]}
                      host={session.host}
                      token={session.token}
                      onSelect={setSelectedAlbum}
                      loading
                    />
                  ) : visibleArtists.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-icon">
                        <Icon name="artist" size={34} />
                      </div>
                      <p>No artists found in your library.</p>
                    </div>
                  ) : (
                    <div className="artist-grid">
                      {visibleArtists.map((ar) => {
                        // Properly check if the artist has an image before requesting it
                        const hasImage = ar.ImageTags && ar.ImageTags.Primary;
                        const img = hasImage
                          ? getImageUrl(
                              session.host,
                              ar.Id,
                              session.token,
                              ar.ImageTags.Primary,
                            )
                          : null;

                        return (
                          <button
                            key={ar.Id}
                            className="artist-card"
                            onClick={() => setSelectedArtist(ar)}
                          >
                            <div className="artist-avatar">
                              {img ? (
                                <img src={img} alt={ar.Name} loading="lazy" />
                              ) : (
                                <div className="cover-fallback">
                                  <Icon name="music" size={28} />
                                </div>
                              )}
                            </div>
                            <div className="artist-name">{ar.Name}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

          {!showSettings && !query && page === 'recent' && !selectedAlbum && (
            <div className="page-container library-page">
              <h1 className="page-title">Recently Played</h1>
              {libraryLoading ? (
                <TrackSkeletonList count={7} />
              ) : visibleRecentPlayed.length === 0 ? (
                <div className="empty">Nothing played yet</div>
              ) : (
                <div className="track-list">
                  {visibleRecentPlayed.map((t, i) => (
                    <SongRow
                      key={t.Id}
                      track={t}
                      tracks={visibleRecentPlayed}
                      idx={i}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {!showSettings &&
            !query &&
            page === 'favorites' &&
            !selectedAlbum && (
              <div className="page-container library-page">
                <h1 className="page-title">Favorites</h1>
                {libraryLoading ? (
                  <TrackSkeletonList count={6} />
                ) : visibleFavorites.length === 0 &&
                  visibleFavoriteSongs.length === 0 ? (
                  <div className="empty">No favorites yet</div>
                ) : (
                  <>
                    {visibleFavoriteSongs.length > 0 && (
                      <section className="favorites-section">
                        <h2 className="section-title">Tracks</h2>
                        <div className="track-list">
                          {visibleFavoriteSongs.map((track, index) => (
                            <SongRow
                              key={track.Id}
                              track={track}
                              tracks={visibleFavoriteSongs}
                              idx={index}
                              showAlbum
                            />
                          ))}
                        </div>
                      </section>
                    )}
                    {visibleFavorites.length > 0 && (
                      <section className="favorites-section">
                        <h2 className="section-title">Albums</h2>
                        <AlbumGrid
                          {...albumInteractions}
                          albums={visibleFavorites}
                          host={session.host}
                          token={session.token}
                          onSelect={setSelectedAlbum}
                        />
                      </section>
                    )}
                  </>
                )}
              </div>
            )}

          {!showSettings &&
            !query &&
            page === 'playlists' &&
            !selectedAlbum && (
              <div className="page-container library-page playlists-page">
                {selectedPlaylist ? (
                  <>
                    <button
                      className="back-btn playlist-detail-back"
                      onClick={() => setSelectedPlaylist(null)}
                    >
                      <Icon name="arrow-left" size={14} /> All playlists
                    </button>
                    <div className="playlist-page-heading">
                      <div>
                        <p className="eyebrow">Playlist</p>
                        <h1 className="page-title">{selectedPlaylist.Name}</h1>
                      </div>
                      <div className="playlist-detail-actions">
                        <span>{playlistTracks.length} tracks</span>
                        <button
                          type="button"
                          className="playlist-options-button"
                          aria-label="Playlist options"
                          title="Playlist options"
                          onClick={(event) =>
                            openContextMenu(event, selectedPlaylist, 'playlist')
                          }
                        >
                          <Icon name="more-horizontal" size={17} />
                        </button>
                      </div>
                    </div>
                    {playlistLoading ? (
                      <TrackSkeletonList count={6} />
                    ) : playlistTracks.length ? (
                      <div className="track-list">
                        {playlistTracks.map((track, index) => (
                          <SongRow
                            key={`${track.Id}-${index}`}
                            track={track}
                            tracks={playlistTracks}
                            idx={index}
                            showAlbum
                            playlist={selectedPlaylist}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="empty">This playlist is empty.</div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="playlist-page-heading">
                      <div>
                        <p className="eyebrow">Personal collection</p>
                        <h1 className="page-title">Playlists</h1>
                      </div>
                      <button
                        className="playlist-create-button"
                        onClick={() => setPlaylistTarget({ ids: [] })}
                      >
                        <Icon name="playlist" size={15} /> New playlist
                      </button>
                    </div>
                    {libraryLoading ? (
                      <TrackSkeletonList count={5} />
                    ) : visiblePlaylists.length ? (
                      <div className="playlist-grid">
                        {visiblePlaylists.map((playlist, index) => (
                          <div
                            className="playlist-card"
                            key={playlist.Id}
                            onContextMenu={(event) =>
                              openContextMenu(event, playlist, 'playlist')
                            }
                          >
                            <button
                              type="button"
                              className="playlist-card-open"
                              onClick={() => setSelectedPlaylist(playlist)}
                              aria-label={`Open ${playlist.Name}`}
                            >
                              <span className="playlist-card-index">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <span className="playlist-card-icon">
                                <Icon name="playlist" size={22} />
                              </span>
                              <strong>{playlist.Name}</strong>
                              <span>{playlist.ChildCount || 0} tracks</span>
                              <Icon name="next" size={15} />
                            </button>
                            <button
                              type="button"
                              className="playlist-options-button playlist-card-menu"
                              aria-label={`Options for ${playlist.Name}`}
                              title="Playlist options"
                              onClick={(event) =>
                                openContextMenu(event, playlist, 'playlist')
                              }
                            >
                              <Icon name="more-horizontal" size={17} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="empty">
                        No playlists yet. Create one to start a collection.
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

          {showSettings && (
            <SettingsPage
              session={session}
              appearanceMode={appearanceMode}
              onAppearanceModeChange={setAppearanceMode}
              accentColor={accentColor}
              onAccentColorChange={setAccentColor}
              audioBitRate={audioBitRate}
              onAudioBitRateChange={setAudioBitRate}
              crossfadeSeconds={crossfadeSeconds}
              onCrossfadeChange={setCrossfadeSeconds}
              gaplessPlayback={gaplessPlayback}
              onGaplessChange={setGaplessPlayback}
              playbackRate={playbackRate}
              onPlaybackRateChange={setPlaybackRate}
              minimizeToTray={minimizeToTray}
              onMinimizeToTrayChange={setMinimizeToTray}
              onReloadLibrary={() => setLibraryRefreshKey((key) => key + 1)}
              libraryLoading={libraryLoading}
              onToast={setToast}
            />
          )}
        </main>
      </div>

      <Player
        track={currentTrack}
        coverUrl={coverUrl}
        isVisible={Boolean(currentTrack)}
        isPlaying={isPlaying}
        currentTime={displayTime}
        duration={totalDuration}
        onPlayPause={togglePlay}
        onSeek={handleSeek}
        onNext={next}
        onPrev={prev}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onShuffle={() => setShuffle((value) => !value)}
        onRepeat={() =>
          setRepeatMode((mode) =>
            mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off',
          )
        }
        queueCount={queue.length}
        queueOpen={queueOpen}
        onOpenQueue={() => setQueueOpen(true)}
        onOpenFullscreen={() => currentTrack && setFullscreen(true)}
      />

      {fullscreen && currentTrack && (
        <FullscreenPlayer
          track={currentTrack}
          coverUrl={coverUrl}
          isPlaying={isPlaying}
          currentTime={displayTime}
          duration={totalDuration}
          onPlayPause={togglePlay}
          onSeek={handleSeek}
          onNext={next}
          onPrev={prev}
          shuffle={shuffle}
          repeatMode={repeatMode}
          onShuffle={() => setShuffle((value) => !value)}
          onRepeat={() =>
            setRepeatMode((mode) =>
              mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off',
            )
          }
          queueCount={queue.length}
          queueOpen={queueOpen}
          onOpenQueue={() => setQueueOpen(true)}
          onClose={() => setFullscreen(false)}
        />
      )}

      {queueOpen && (
        <QueuePanel
          queue={queue}
          queueIndex={queueIndex}
          queueLabel={queueLabel}
          playerVisible={Boolean(currentTrack)}
          onClose={() => setQueueOpen(false)}
          onPlay={(index) => playFromQueue(queue, index, queueLabel)}
          onMove={moveQueueTrack}
          onRemove={removeQueueTrack}
          onSave={() =>
            setPlaylistTarget({ ids: queue.map((track) => track.Id) })
          }
          onClear={clearQueue}
        />
      )}

      <ContextMenu
        menu={contextMenu}
        isFavorite={contextMenu ? isFavorite(contextMenu.item) : false}
        onAction={handleContextAction}
      />

      {playlistTarget && (
        <PlaylistDialog
          playlists={playlists}
          canChoose={playlistTarget.ids.length > 0}
          onClose={() => setPlaylistTarget(null)}
          onChoose={addTargetToPlaylist}
          onCreate={createTargetPlaylist}
        />
      )}

      {playlistEditor && (
        <PlaylistEditDialog
          playlist={playlistEditor}
          onClose={() => setPlaylistEditor(null)}
          onSave={savePlaylistName}
        />
      )}

      {confirmAction && (
        <div className="dialog-scrim" role="presentation">
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <p className="eyebrow">
              {confirmAction.type === 'playlist' ||
              confirmAction.type === 'playlist-track'
                ? 'Playlist action'
                : 'Server library action'}
            </p>
            <h2 id="delete-title">
              {confirmAction.type === 'playlist'
                ? 'Delete playlist?'
                : confirmAction.type === 'playlist-track'
                  ? 'Remove track from playlist?'
                  : `Delete ${confirmAction.type === 'album' ? 'album' : 'track'}?`}
            </h2>
            {confirmAction.type === 'playlist' ? (
              <p>
                Delete <strong>{confirmAction.item.Name}</strong> from your
                playlists? The tracks will stay in your Jellyfin library.
              </p>
            ) : confirmAction.type === 'playlist-track' ? (
              <p>
                Remove <strong>{confirmAction.item.Name}</strong> from{' '}
                <strong>{confirmAction.playlist.Name}</strong>? The track will
                stay in your library.
              </p>
            ) : (
              <p>
                <strong>{confirmAction.item.Name}</strong> will be deleted from
                your Jellyfin library and storage. This cannot be undone.
              </p>
            )}
            <div className="dialog-actions">
              <button
                className="dialog-secondary"
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button className="dialog-danger" onClick={confirmDelete}>
                {confirmAction.type === 'playlist'
                  ? 'Delete playlist'
                  : confirmAction.type === 'playlist-track'
                    ? 'Remove track'
                    : 'Delete from server'}
              </button>
            </div>
          </section>
        </div>
      )}

      {toast && (
        <div
          className={`app-toast ${currentTrack ? 'with-player' : ''}`}
          role="status"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
