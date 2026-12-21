export type DiscordStatus = 'online' | 'idle' | 'dnd' | 'offline';

export interface LanyardTimestamps {
  start?: number;
  end?: number;
}

export interface LanyardActivity {
  type: number;
  name: string;
  state?: string;
  details?: string;
  timestamps?: LanyardTimestamps | null;
}

export interface LanyardSpotify {
  track_id?: string | null;
  song: string;
  artist: string;
  album?: string;
  album_art_url?: string | null;
  timestamps?: LanyardTimestamps | null;
}

export interface LanyardApiData {
  discord_user: {
    id: string;
    username: string;
    global_name?: string | null;
    avatar?: string | null;
  };
  discord_status: DiscordStatus;
  listening_to_spotify?: boolean;
  spotify?: LanyardSpotify | null;
  activities?: LanyardActivity[];
}

export interface SpotifyProgress {
  durationMs: number;
  elapsedMs: number;
  progress: number;
}

export type PresenceActivity =
  | {
      kind: 'spotify';
      key: string;
      progressKey: string;
      song: string;
      artist: string;
      albumArtUrl: string | null;
      trackUrl: string | null;
      progress: SpotifyProgress | null;
    }
  | {
      kind: 'game';
      key: string;
      name: string;
      elapsedText: string | null;
    }
  | {
      kind: 'none';
      key: string;
    };

export interface FormattedPresence {
  username: string;
  status: DiscordStatus;
  statusLabel: string;
  statusColor: string;
  avatarUrl: string | null;
  activity: string;
  activityBlock: PresenceActivity;
}

const STATUS_META: Record<DiscordStatus, { label: string; color: string }> = {
  online: { label: 'Online', color: '#00E5FF' },
  idle: { label: 'Idle', color: '#F4F1EA' },
  dnd: { label: 'Do not disturb', color: '#FF2E88' },
  offline: { label: 'Offline', color: 'rgba(244, 241, 234, 0.45)' },
};

export function getStatusMeta(status: DiscordStatus): { label: string; color: string } {
  return STATUS_META[status] ?? STATUS_META.offline;
}

export function buildDiscordAvatarUrl(
  userId: string,
  avatarHash?: string | null,
  size = 64,
): string | null {
  if (!userId || !avatarHash) {
    return null;
  }
  return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.png?size=${size}`;
}

export function computeSpotifyProgress(
  timestamps?: LanyardTimestamps | null,
  nowMs = Date.now(),
): SpotifyProgress | null {
  if (!timestamps) {
    return null;
  }
  const { start, end } = timestamps;
  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return null;
  }
  const durationMs = end - start;
  const elapsedMs = Math.max(0, Math.min(durationMs, nowMs - start));
  const progress = Math.max(0, Math.min(1, elapsedMs / durationMs));
  return { durationMs, elapsedMs, progress };
}

export function formatElapsedTime(
  startMs?: number | null,
  nowMs = Date.now(),
): string | null {
  if (typeof startMs !== 'number' || !Number.isFinite(startMs) || startMs <= 0) {
    return null;
  }
  const diffMs = Math.max(0, nowMs - startMs);
  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) {
    return 'just started';
  }
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

export function formatLanyardPresence(
  data: LanyardApiData,
  nowMs = Date.now(),
): FormattedPresence {
  const user = data.discord_user;
  const status: DiscordStatus =
    data.discord_status in STATUS_META ? data.discord_status : 'offline';
  const statusMeta = getStatusMeta(status);

  let activity = statusMeta.label.toLowerCase();
  let activityBlock: PresenceActivity = { kind: 'none', key: 'none' };

  if (data.listening_to_spotify && data.spotify?.song && data.spotify?.artist) {
    const sp = data.spotify;
    const trackId = sp.track_id || null;
    const startVal = sp.timestamps?.start ?? 0;
    const trackKey = trackId ?? `${sp.song}::${sp.artist}`;

    activity = `listening to ${sp.song} - ${sp.artist}`;
    activityBlock = {
      kind: 'spotify',
      key: `spotify:${trackKey}:${startVal}`,
      progressKey: `${trackId ?? sp.song}-${startVal}`,
      song: sp.song,
      artist: sp.artist,
      albumArtUrl: sp.album_art_url ?? null,
      trackUrl: trackId
        ? `https://open.spotify.com/track/${encodeURIComponent(trackId)}`
        : null,
      progress: computeSpotifyProgress(sp.timestamps, nowMs),
    };
  } else if (Array.isArray(data.activities)) {
    const gameOrApp = data.activities.find((item) => item.type === 0 && item.name);
    if (gameOrApp) {
      activity = gameOrApp.name;
      activityBlock = {
        kind: 'game',
        key: `game:${gameOrApp.name}`,
        name: gameOrApp.name,
        elapsedText: formatElapsedTime(gameOrApp.timestamps?.start, nowMs),
      };
    }
  }

  return {
    username: user.global_name || user.username,
    status,
    statusLabel: statusMeta.label,
    statusColor: statusMeta.color,
    avatarUrl: buildDiscordAvatarUrl(user.id, user.avatar, 128),
    activity,
    activityBlock,
  };
}
