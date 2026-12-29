import { create } from 'zustand';

interface AppState {
  focusedId: string | null;   // null = cinematic overview
  settled: boolean;           // true once the camera transition has finished
  menuOpen: boolean;
  request: number;            // bumps on every focus call, so "Overview" also resets a panned view
  focus: (id: string | null) => void;
  setSettled: (value: boolean) => void;
  toggleMenu: () => void;
}

export const useStore = create<AppState>((set) => ({
  focusedId: null,
  settled: true,
  menuOpen: true,
  request: 0,
  focus: (id) => set((s) => ({ focusedId: id, settled: false, request: s.request + 1 })),
  setSettled: (value) => set({ settled: value }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
}));
