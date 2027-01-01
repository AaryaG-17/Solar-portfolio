import { create } from 'zustand';
import saved from './data/layout.json';

export type Block = 'top' | 'left' | 'right';
export interface Place { x?: number; y?: number; w?: number } // x and w in vw, y in vh
export interface Extra extends Place { id: string; text: string }
export interface Override {
  removed?: ('left' | 'right')[];
  extras?: Extra[];
  name?: string;
  section?: string;
  summary?: string;
  items?: string[];
  place?: Partial<Record<Block, Place>>;
}

interface Editor {
  layout: Record<string, Override>;
  editing: boolean;
  status: string;
  toggle: () => void;
  update: (id: string, patch: Override) => void;
  move: (id: string, block: Block, place: Place) => void;
  reset: (id: string) => void;
  save: () => Promise<void>;
}

export const useEditor = create<Editor>((set, get) => ({
  layout: saved as Record<string, Override>,
  editing: false,
  status: '',
  toggle: () => set((s) => ({ editing: !s.editing })),
  update: (id, patch) =>
    set((s) => ({ status: 'Unsaved changes', layout: { ...s.layout, [id]: { ...s.layout[id], ...patch } } })),
  move: (id, block, place) =>
    get().update(id, {
      place: { ...get().layout[id]?.place, [block]: { ...get().layout[id]?.place?.[block], ...place } },
    }),
  reset: (id) =>
    set((s) => {
      const { [id]: _, ...rest } = s.layout;
      return { layout: rest, status: 'Unsaved changes' };
    }),
  save: async () => {
    const res = await fetch('/__save-layout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(get().layout),
    }).catch(() => null);
    set({ status: res?.ok ? 'Saved' : 'Save failed. Is npm run dev running?' });
  },
}));

window.addEventListener('beforeunload', (e) => {
  if (useEditor.getState().status === 'Unsaved changes') e.preventDefault();
});
