import { useEffect, useState } from 'react';
import { SPOTIFY_PREVIEW_API_URL } from '../config';

export interface PreviewTrackInput {
  id: string;
  previewUrl: string | null;
  spotifyTrackId: string | null;
}

export interface PreviewState {
  playingId: string | null;
  activeId: string | null;
  progressById: Record<string, number>;
  unavailableIds: string[];
  volume: number;
}

export interface AudioAdapter {
  setSrc: (url: string) => void;
  getSrc: () => string;
  play: () => Promise<void>;
  pause: () => void;
  resetTime: () => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
}

export type PreviewFetcher = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

export interface PreviewController {
  getState: () => PreviewState;
  subscribe: (listener: (state: PreviewState) => void) => () => void;
  toggle: (track: PreviewTrackInput) => Promise<void>;
  play: (track: PreviewTrackInput) => Promise<void>;
  pause: () => void;
  setVolume: (volume: number) => void;
  handleTimeUpdate: () => void;
  handleEnded: () => void;
  handleError: () => Promise<void>;
  handleVisibilityHidden: () => void;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function createPreviewController(
  adapter: AudioAdapter,
  fetcher: PreviewFetcher,
  apiBaseUrl: string = SPOTIFY_PREVIEW_API_URL,
): PreviewController {
  let state: PreviewState = {
    playingId: null,
    activeId: null,
    progressById: {},
    unavailableIds: [],
    volume: 0.7,
  };

  let activeTrack: PreviewTrackInput | null = null;
  let currentAttempt = 0;
  let failedAttempts = new Set<number>();
  const retriedIds = new Set<string>();
  const unavailableSet = new Set<string>();
  const resolvedUrlById = new Map<string, string>();
  const listeners = new Set<(next: PreviewState) => void>();

  adapter.setVolume(state.volume);

  const emit = () => {
    const snapshot: PreviewState = {
      ...state,
      progressById: { ...state.progressById },
      unavailableIds: Array.from(unavailableSet),
    };
    listeners.forEach((fn) => fn(snapshot));
  };

  const resetProgressFor = (id: string | null) => {
    if (!id) {
      return;
    }
    state.progressById = { ...state.progressById, [id]: 0 };
  };

  const markUnavailable = (id: string) => {
    unavailableSet.add(id);
    if (state.activeId === id) {
      state.playingId = null;
      resetProgressFor(id);
    }
    emit();
  };

  const tryRecoverOrFail = async (track: PreviewTrackInput, attempt: number): Promise<void> => {
    if (failedAttempts.has(attempt)) {
      return;
    }
    failedAttempts.add(attempt);

    if (attempt !== currentAttempt) {
      return;
    }

    const canRetry = Boolean(apiBaseUrl && track.spotifyTrackId && !retriedIds.has(track.id));
    if (!canRetry) {
      markUnavailable(track.id);
      return;
    }

    retriedIds.add(track.id);

    try {
      const endpoint = `${apiBaseUrl.replace(/\/+$/, '')}/?trackId=${encodeURIComponent(track.spotifyTrackId!)}`;
      const res = await fetcher(endpoint);
      if (!res.ok) {
        if (attempt === currentAttempt) {
          markUnavailable(track.id);
        }
        return;
      }
      const data = (await res.json()) as { previewUrl?: unknown } | null;
      const nextUrl =
        data && typeof data.previewUrl === 'string' && data.previewUrl.trim().length > 0
          ? data.previewUrl.trim()
          : null;

      if (attempt !== currentAttempt) {
        return;
      }

      if (!nextUrl) {
        markUnavailable(track.id);
        return;
      }

      resolvedUrlById.set(track.id, nextUrl);
      const retryAttempt = ++currentAttempt;
      adapter.pause();
      adapter.resetTime();
      adapter.setSrc(nextUrl);
      adapter.setVolume(state.volume);
      state.playingId = track.id;
      state.activeId = track.id;
      resetProgressFor(track.id);
      emit();

      try {
        await adapter.play();
      } catch (err) {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'AbortError' || retryAttempt !== currentAttempt) {
          return;
        }
        markUnavailable(track.id);
      }
    } catch {
      if (attempt === currentAttempt) {
        markUnavailable(track.id);
      }
    }
  };

  const play = async (track: PreviewTrackInput): Promise<void> => {
    const previousId = state.activeId;
    if (previousId && previousId !== track.id) {
      adapter.pause();
      adapter.resetTime();
      resetProgressFor(previousId);
    }

    if (unavailableSet.has(track.id)) {
      state.playingId = null;
      state.activeId = track.id;
      emit();
      return;
    }

    activeTrack = track;
    const attempt = ++currentAttempt;
    const candidateUrl = resolvedUrlById.get(track.id) ?? track.previewUrl;

    if (!candidateUrl) {
      state.activeId = track.id;
      state.playingId = null;
      resetProgressFor(track.id);
      emit();
      await tryRecoverOrFail(track, attempt);
      return;
    }

    if (previousId !== track.id || adapter.getSrc() !== candidateUrl) {
      adapter.resetTime();
      adapter.setSrc(candidateUrl);
      resetProgressFor(track.id);
    }

    adapter.setVolume(state.volume);
    state.activeId = track.id;
    state.playingId = track.id;
    emit();

    try {
      await adapter.play();
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      if (name === 'AbortError' || attempt !== currentAttempt) {
        return;
      }
      await tryRecoverOrFail(track, attempt);
    }
  };

  const pause = () => {
    adapter.pause();
    if (state.playingId !== null) {
      state.playingId = null;
      emit();
    }
  };

  const toggle = async (track: PreviewTrackInput): Promise<void> => {
    if (state.playingId === track.id) {
      pause();
      return;
    }
    await play(track);
  };

  const setVolume = (value: number) => {
    const next = clamp01(value);
    state.volume = next;
    adapter.setVolume(next);
    emit();
  };

  const handleTimeUpdate = () => {
    const id = state.playingId ?? state.activeId;
    if (!id) {
      return;
    }
    const duration = adapter.getDuration();
    const current = adapter.getCurrentTime();
    const progress = duration > 0 ? clamp01(current / duration) : 0;
    state.progressById = { ...state.progressById, [id]: progress };
    emit();
  };

  const handleEnded = () => {
    const id = state.playingId ?? state.activeId;
    state.playingId = null;
    if (id) {
      resetProgressFor(id);
    }
    adapter.resetTime();
    emit();
  };

  const handleError = async (): Promise<void> => {
    if (!activeTrack) {
      return;
    }
    await tryRecoverOrFail(activeTrack, currentAttempt);
  };

  const handleVisibilityHidden = () => {
    if (state.playingId !== null) {
      pause();
    }
  };

  return {
    getState: () => ({
      ...state,
      progressById: { ...state.progressById },
      unavailableIds: Array.from(unavailableSet),
    }),
    subscribe: (listener) => {
      listeners.add(listener);
      listener({
        ...state,
        progressById: { ...state.progressById },
        unavailableIds: Array.from(unavailableSet),
      });
      return () => {
        listeners.delete(listener);
      };
    },
    toggle,
    play,
    pause,
    setVolume,
    handleTimeUpdate,
    handleEnded,
    handleError,
    handleVisibilityHidden,
  };
}

let sharedController: PreviewController | null = null;
let sharedAudio: HTMLAudioElement | null = null;
let visibilityBound = false;

function getSharedController(): PreviewController | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }

  if (!sharedController) {
    const audio = new Audio();
    audio.preload = 'none';
    sharedAudio = audio;

    const adapter: AudioAdapter = {
      setSrc: (url) => {
        audio.src = url;
      },
      getSrc: () => audio.getAttribute('src') ?? '',
      play: () => audio.play(),
      pause: () => audio.pause(),
      resetTime: () => {
        try {
          audio.currentTime = 0;
        } catch {
          // ignore before metadata is loaded
        }
      },
      setVolume: (v) => {
        audio.volume = v;
      },
      getCurrentTime: () => audio.currentTime || 0,
      getDuration: () => audio.duration || 0,
    };

    const controller = createPreviewController(
      adapter,
      (url) => fetch(url),
      SPOTIFY_PREVIEW_API_URL,
    );

    audio.addEventListener('timeupdate', () => controller.handleTimeUpdate());
    audio.addEventListener('ended', () => controller.handleEnded());
    audio.addEventListener('error', () => {
      void controller.handleError();
    });

    if (!visibilityBound) {
      visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') {
          controller.handleVisibilityHidden();
        }
      });
    }

    sharedController = controller;
  }

  return sharedController;
}

export function usePreviewPlayer() {
  const [state, setState] = useState<PreviewState>(() => ({
    playingId: null,
    activeId: null,
    progressById: {},
    unavailableIds: [],
    volume: 0.7,
  }));

  useEffect(() => {
    const controller = getSharedController();
    if (!controller) {
      return;
    }
    return controller.subscribe(setState);
  }, []);

  return {
    state,
    toggle: (track: PreviewTrackInput) => {
      const controller = getSharedController();
      if (controller) {
        void controller.toggle(track);
      }
    },
    setVolume: (volume: number) => {
      const controller = getSharedController();
      if (controller) {
        controller.setVolume(volume);
      }
    },
    getAudioElement: () => sharedAudio,
  };
}
