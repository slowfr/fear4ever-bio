const envSiteUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL
    ? String(import.meta.env.VITE_SITE_URL).trim()
    : '';
const isDev =
  typeof import.meta !== 'undefined' && import.meta.env ? Boolean(import.meta.env.DEV) : false;

export const SITE_URL = envSiteUrl || (isDev ? 'https://example.github.io/' : '');
export const HERO_PHOTO_ID = '34305';
export const CONTACT_EMAIL = 'fearfourever@emailthing.xyz';
export const LANYARD_USER_ID = '805446922901913641';
export const SPOTIFY_PLAYLIST_URL =
  'https://open.spotify.com/playlist/2vQx6TWqYk9uhcmrMZCID1?si=a01abc302d31474e';
export const SPOTIFY_PREVIEW_API_URL = 'https://spotify-preview.vix2powered.workers.dev';
const envSubmissionsUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUBMISSIONS_API_URL
    ? String(import.meta.env.VITE_SUBMISSIONS_API_URL).trim()
    : '';
export const SUBMISSIONS_API_URL =
  envSubmissionsUrl || 'https://spotify-preview.vix2powered.workers.dev/submissions';

export const SOCIALS = {
  instagram: 'https://www.instagram.com/fearfourever',
  tiktok: 'https://www.tiktok.com/@numaiambere',
  discordHandle: 'numaiambere',
  discordServer: 'https://discord.com/invite/CJAQaGzgxd',
} as const;

export const SITE_META = {
  title: 'vix2powered / slowframes',
  description:
    'I build PCs, always messing around with AI to make cool stuff, and barely ever leave the house. Coding, gaming, music, photography.',
  themeColor: '#0A0A0F',
  ogImagePath: 'og-image.png',
} as const;
