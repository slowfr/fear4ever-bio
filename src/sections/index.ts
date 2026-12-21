import type { ComponentType } from 'react';
import { Profile } from './Profile';
import { Loadout } from './Loadout';
import { Rotation } from './Rotation';
import { Gallery } from './Gallery';
import { Mantras } from './Mantras';
import { Transmission } from './Transmission';

export interface SectionEntry {
  id: string;
  Component: ComponentType;
}

export const CONTENT_SECTIONS: SectionEntry[] = [
  { id: 'profile', Component: Profile },
  { id: 'loadout', Component: Loadout },
  { id: 'rotation', Component: Rotation },
  { id: 'gallery', Component: Gallery },
  { id: 'mantras', Component: Mantras },
  { id: 'transmission', Component: Transmission },
];
