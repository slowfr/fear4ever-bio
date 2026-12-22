export type Identity = 'vix2powered' | 'slowframes';

export const IDENTITY_LINES: Record<Identity, { line1: string[]; line2: string[] }> = {
  vix2powered: {
    line1: ['V', 'I', 'X'],
    line2: ['2', 'P', 'O', 'W', 'E', 'R', 'E', 'D'],
  },
  slowframes: {
    line1: ['S', 'L', 'O', 'W'],
    line2: ['F', 'R', 'A', 'M', 'E', 'S'],
  },
};

export const HERO_FIT_MAX_PX = 250;
export const HERO_FIT_MIN_PX = 48;
export const HERO_LINE_WIDTH_RATIO = 0.96;
export const HERO_LINE_HEIGHT_FACTOR = 0.86;
