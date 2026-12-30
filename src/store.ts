import { create } from 'zustand';
import { bodies, bodyById } from './data/bodies';

// The tour runs from the Sun outward and does not wrap around.
export const tour = ['sun', ...bodies.filter((b) => b.parent === 'sun').map((b) => b.id)];

// A moon counts as its planet, so the tour carries on from there.
export const tourIndex = (id: string | null) => {
  const body = id ? bodyById(id) : undefined;
  return tour.indexOf(body && body.parent && body.parent !== 'sun' ? body.parent : id ?? '');
};

interface AppState {
  focusedId: string | null;   // null = cinematic overview
  settled: boolean;           // true once the camera transition has finished
  menuOpen: boolean;
  request: number;            // bumps on every focus call, so "Overview" also resets a panned view
  journey: boolean;           // guided planet-by-planet tour
  startJourney: () => void;
  step: (dir: 1 | -1) => void;
  focus: (id: string | null) => void;
  setSettled: (value: boolean) => void;
  toggleMenu: () => void;
}

export const useStore = create<AppState>((set) => ({
  focusedId: null,
  settled: true,
  menuOpen: false,
  journey: false,
  startJourney: () =>
    set((s) => ({ journey: true, menuOpen: false, focusedId: tour[0], settled: false, request: s.request + 1 })),
  step: (dir) =>
    set((s) => {
      const next = tourIndex(s.focusedId) + dir;
      // Nothing before the Sun or past Neptune, and Mercury has no previous planet.
      if (next < 0 || next >= tour.length || (dir === -1 && s.focusedId === 'mercury')) return s;
      return { focusedId: tour[next], settled: false, request: s.request + 1 };
    }),
  request: 0,
  focus: (id) => set((s) => ({ focusedId: id, journey: id !== null && s.journey, settled: false, request: s.request + 1 })),
  setSettled: (value) => set({ settled: value }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
}));
