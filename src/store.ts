import { create } from 'zustand';

interface AppState {
  focusedId: string | null;   // null = cinematic overview
  settled: boolean;           // true once the camera transition has finished
  menuOpen: boolean;
  focus: (id: string | null) => void;
  setSettled: (value: boolean) => void;
  toggleMenu: () => void;
}

export const useStore = create<AppState>((set) => ({
  focusedId: null,
  settled: true,
  menuOpen: true,
  focus: (id) => set({ focusedId: id, settled: false }),
  setSettled: (value) => set({ settled: value }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
}));
