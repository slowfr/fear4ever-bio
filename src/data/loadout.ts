export type LoadoutId = 'coding' | 'gaming' | 'music' | 'photography';

export interface LoadoutItem {
  id: LoadoutId;
  title: string;
  description: string;
  items: readonly string[];
  itemLinks?: Readonly<Record<string, string>>;
  countUnit: { singular: string; plural: string };
  link?: { label: string; href: string };
  mark: 'crosshair' | 'sparkle';
  surfaceClass: string;
  textClass: string;
  borderClass?: string;
}

export const LOADOUT_PANELS: readonly LoadoutItem[] = [
  {
    id: 'coding',
    title: 'CODING',
    description:
      "I don't really code. I build PCs, tweak hardware, and use AI to put cool things together. (this whole website is fully vibe coded ;))",
    items: ['custom PCs', 'hardware', 'AI builds'],
    countUnit: { singular: 'item', plural: 'items' },
    mark: 'crosshair',
    surfaceClass: 'bg-pink',
    textClass: 'text-ink',
  },
  {
    id: 'gaming',
    title: 'GAMING',
    description:
      'Late night lobbies, co-op chaos, and story games when they actually grab me.',
    items: [
      'Fortnite',
      'CS2',
      'Watch Dogs 2',
      'Phasmophobia',
      'Escape the Backrooms',
      'Roblox',
      'Stray',
    ],
    itemLinks: {
      Fortnite: 'https://www.fortnite.com',
      CS2: 'https://www.counter-strike.net/cs2',
      'Watch Dogs 2': 'https://www.ubisoft.com/en-us/game/watch-dogs/watch-dogs-2',
      Phasmophobia: 'https://store.steampowered.com/app/739630/Phasmophobia/',
      'Escape the Backrooms': 'https://store.steampowered.com/app/1943950/Escape_the_Backrooms/',
      Roblox: 'https://www.roblox.com',
      Stray: 'https://stray.game',
    },
    countUnit: { singular: 'game', plural: 'games' },
    mark: 'sparkle',
    surfaceClass: 'bg-purple',
    textClass: 'text-paper',
  },
  {
    id: 'music',
    title: 'MUSIC',
    description:
      'Whatever sounds good really. Lots of breakcore and jungle, atmospheric udie-style tracks, puresnow, and other chill stuff.',
    items: ['breakcore', 'jungle', 'puresnow', 'udiennx', 'chill'],
    countUnit: { singular: 'item', plural: 'items' },
    link: { label: 'hear it', href: '#rotation' },
    mark: 'sparkle',
    surfaceClass: 'bg-ink',
    textClass: 'text-paper',
    borderClass: 'border-[3px] border-pink',
  },
  {
    id: 'photography',
    title: 'PHOTOGRAPHY',
    description:
      'Anything that looks cool. Portraits, empty streets, cars, night walks, and long exposures.',
    items: ['portraits', 'streets', 'cars', 'night', 'long exposure'],
    countUnit: { singular: 'item', plural: 'items' },
    link: { label: 'see the photos', href: '#gallery' },
    mark: 'crosshair',
    surfaceClass: 'bg-paper',
    textClass: 'text-ink',
  },
] as const;

export function formatLoadoutCount(panel: Pick<LoadoutItem, 'items' | 'countUnit'>): string {
  const count = panel.items.length;
  const unit = count === 1 ? panel.countUnit.singular : panel.countUnit.plural;
  return `${count} ${unit}`;
}

export function getLoadoutGridTemplate(activeIndex: number | null, total = 4): string {
  if (total <= 0) return '';
  if (activeIndex === null || activeIndex < 0 || activeIndex >= total) {
    return Array.from({ length: total }, () => '25fr').join(' ');
  }
  const rest = total > 1 ? 54 / (total - 1) : 100;
  return Array.from({ length: total }, (_, idx) => (idx === activeIndex ? '46fr' : `${rest}fr`)).join(
    ' ',
  );
}
