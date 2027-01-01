import { create } from 'zustand';
import { bodies, type Body } from './data/bodies';

export type Doc = Pick<Body, 'name' | 'section'> & Body['content'];

interface Editor {
  docs: Record<string, Doc>;
  dirty: string[];
  status: string;
  editing: boolean;
  toggle: () => void;
  update: (id: string, patch: Partial<Doc>) => void;
  save: () => Promise<void>;
}

export const useEditor = create<Editor>((set, get) => ({
  docs: Object.fromEntries(bodies.map((b) => [b.id, { name: b.name, section: b.section, ...b.content }])),
  dirty: [],
  status: '',
  editing: false,
  toggle: () => set((s) => ({ editing: !s.editing })),
  update: (id, patch) =>
    set((s) => ({
      docs: { ...s.docs, [id]: { ...s.docs[id], ...patch } },
      dirty: s.dirty.includes(id) ? s.dirty : [...s.dirty, id],
      status: 'Unsaved changes',
    })),
  save: async () => {
    const { docs, dirty } = get();
    if (!dirty.length) return;
    const body = JSON.stringify(Object.fromEntries(dirty.map((id) => [id, docs[id]])));
    const res = await fetch('/__save-content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => null);
    if (!res?.ok) return set({ status: 'Save failed. Is npm run dev running?' });
    // Keep anything typed while the save was in flight marked as unsaved.
    const still = get().dirty.filter((id) => get().docs[id] !== docs[id]);
    set({ dirty: still, status: still.length ? 'Unsaved changes' : 'Saved to bodies.ts' });
  },
}));

window.addEventListener('beforeunload', (e) => {
  if (useEditor.getState().dirty.length) e.preventDefault();
});
