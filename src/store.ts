import { create } from 'zustand';
import { bodies, bodyById } from './data/bodies';

const planets = bodies.filter((b) => b.parent === 'sun').map((b) => b.id);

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
    set((s) => ({ journey: true, menuOpen: false, focusedId: planets[0], settled: false, request: s.request + 1 })),
  step: (dir) =>
    set((s) => {
      const body = s.focusedId ? bodyById(s.focusedId) : undefined;
      // A moon counts as its planet, so the tour carries on from there.
      const at = planets.indexOf(body?.parent === 'sun' ? body.id : body?.parent ?? '');
      const next = at < 0 ? (dir === 1 ? 0 : planets.length - 1) : (at + dir + planets.length) % planets.length;
      return { focusedId: planets[next], settled: false, request: s.request + 1 };
    }),
  request: 0,
  focus: (id) => set((s) => ({ focusedId: id, journey: id !== null && s.journey, settled: false, request: s.request + 1 })),
  setSettled: (value) => set({ settled: value }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
}));
