export interface QuoteItem {
  id: number;
  filename: string;
  text: string;
  attribution: string;
  progressLabel?: string;
  progressPct?: number;
}

export const QUOTES: QuoteItem[] = [
  {
    id: 1,
    filename: 'quote_01.txt',
    text: 'All is number.',
    attribution: 'Pythagorean philosophy',
    progressLabel: 'quote 1 of 4',
    progressPct: 25,
  },
  {
    id: 2,
    filename: 'quote_02.txt',
    text: 'I think, therefore I am.',
    attribution: 'René Descartes',
  },
  {
    id: 3,
    filename: 'quote_03.txt',
    text: "The more I learn, the more I realize how much I don't know.",
    attribution: 'commonly attributed to Einstein',
  },
  {
    id: 4,
    filename: 'quote_04.txt',
    text: 'You cannot step into the same river twice.',
    attribution: 'Heraclitus',
  },
];
