import { useEffect, useState, type CSSProperties } from 'react';
import EditHandle from './EditHandle';
import { useEditor, type Block } from '../editor';
import { bodyById } from '../data/bodies';
import { tour, tourIndex, useStore } from '../store';

const EXIT_MS = 550;

// Information arrives from the four screen edges and frames the focused body.
export default function InfoPanel() {
  const focusedId = useStore((s) => s.focusedId);
  const settled = useStore((s) => s.settled);
  const journey = useStore((s) => s.journey);
  const menuOpen = useStore((s) => s.menuOpen);
  const focus = useStore((s) => s.focus);
  const step = useStore((s) => s.step);
  const startJourney = useStore((s) => s.startJourney);

  const { layout, editing, status, toggle, update, move, reset, save } = useEditor();

  const target = settled ? focusedId : null;
  const [shown, setShown] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  // Slide the old text out before swapping in the new.
  useEffect(() => {
    if (shown === target) {
      const t = setTimeout(() => setVisible(target !== null), 30);
      return () => clearTimeout(t);
    }
    setVisible(false);
    const t = setTimeout(() => setShown(target), shown ? EXIT_MS : 0);
    return () => clearTimeout(t);
  }, [shown, target]);

  useEffect(() => {
    if (!journey) return;
    const onKey = (e: KeyboardEvent) => {
      // Arrow keys move the text cursor while typing.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') { focus(null); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [journey, step, focus]);

  const body = shown ? bodyById(shown) : undefined;
  const own = shown ? layout[shown] : undefined;
  const name = own?.name ?? body?.name ?? '';
  const section = own?.section ?? body?.section ?? '';
  const summary = own?.summary ?? body?.content.summary ?? '';
  const items = own?.items ?? body?.content.items ?? [];
  const shownItems = items.filter((item) => item.trim());
  const removed = own?.removed ?? [];
  const extras = own?.extras ?? [];
  const setExtras = (next: typeof extras) => shown && update(shown, { extras: next });
  const patchExtra = (id: string, patch: object) =>
    setExtras(extras.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = (block: 'left' | 'right') => shown && update(shown, { removed: [...removed, block] });
  const style = (p?: { x?: number; y?: number; w?: number }) => {
    return { '--x': `${p?.x ?? 0}vw`, '--y': `${p?.y ?? 0}vh`, ...(p?.w && { '--w': `${p.w}vw` }) } as CSSProperties;
  };
  const at = (block: Block) => style(own?.place?.[block]);

  return (
    <>
      {!focusedId && (
        <button className="pill journey-start" onClick={startJourney}>
          Start the journey
        </button>
      )}
      {/* The editor exists only while running npm run dev. */}
      {import.meta.env.DEV && focusedId && (
        <div className="editbar">
          <button className="pill" onClick={toggle}>{editing ? 'Done' : 'Edit text'}</button>
          {editing && (
            <>
              <button
                className="pill"
                onClick={() => {
                  const now = useEditor.getState().layout[focusedId]?.extras ?? [];
                  update(focusedId, { extras: [...now, { id: String(Date.now()), text: '' }] });
                }}
              >
                Add section
              </button>
              {(layout[focusedId]?.removed ?? []).map((block) => (
                <button
                  key={block}
                  className="pill"
                  onClick={() => update(focusedId, { removed: layout[focusedId]?.removed?.filter((b) => b !== block) })}
                >
                  Restore {block} text
                </button>
              ))}
              <button className="pill" onClick={save}>Save</button>
              <button className="pill" onClick={() => reset(focusedId)}>Reset this one</button>
            </>
          )}
          <span>{status}</span>
        </div>
      )}
      {body && (
        <div data-body={body.id} className={`surround${visible ? ' visible' : ''}${menuOpen ? ' with-menu' : ''}`} aria-live="polite">
          <header className="edge edge-top" style={at('top')}>
            {editing ? (
              <>
                <EditHandle place={own?.place?.top} onChange={(p) => move(body.id, 'top', p)} />
                <input className="title" aria-label="Name" value={name} onChange={(e) => update(body.id, { name: e.target.value })} />
                <input aria-label="Section" value={section} onChange={(e) => update(body.id, { section: e.target.value })} />
              </>
            ) : (
              <>
                <h2>{name}</h2>
                <p>{section}</p>
              </>
            )}
          </header>
          {!removed.includes('left') && (
          <div className="edge edge-left" style={at('left')}>
            {editing ? (
              <>
                <EditHandle place={own?.place?.left} onChange={(p) => move(body.id, 'left', p)} resizable onDelete={() => remove('left')} />
                <textarea aria-label="Summary" rows={8} value={summary} onChange={(e) => update(body.id, { summary: e.target.value })} />
              </>
            ) : (
              <p>{summary}</p>
            )}
          </div>
          )}
          <div className={`edge edge-right${removed.includes('right') ? ' gone' : ''}`} style={at('right')}>
            {editing ? (
              <>
                <EditHandle place={own?.place?.right} onChange={(p) => move(body.id, 'right', p)} resizable onDelete={() => remove('right')} />
                <textarea aria-label="Details, one paragraph per line" rows={12} value={items.join('\n')} onChange={(e) => update(body.id, { items: e.target.value.split('\n') })} />
              </>
            ) : shownItems.every((item) => item.length < 40) ? (
              <p>{shownItems.join(', ')}</p>
            ) : (
              shownItems.map((item, i) => <p key={i}>{item}</p>)
            )}
            {/* Phones have no room to position extra boxes, so they are listed here. */}
            {extras.map((x) => <p key={x.id} className="phone-only">{x.text}</p>)}
          </div>
          {extras
            .filter((x) => editing || x.text.trim())
            .map((x) => (
              <div key={x.id} className="edge edge-extra" style={style(x)}>
                {editing ? (
                  <>
                    <EditHandle place={x} resizable onChange={(p) => patchExtra(x.id, p)} onDelete={() => setExtras(extras.filter((o) => o.id !== x.id))} />
                    <textarea aria-label="Extra section" rows={4} placeholder="Type here" value={x.text} onChange={(e) => patchExtra(x.id, { text: e.target.value })} />
                  </>
                ) : (
                  <p>{x.text}</p>
                )}
              </div>
            ))}
          <footer className="edge edge-bottom">
            <div>
              {journey && tourIndex(body.id) > 0 && body.id !== 'mercury' && (
                <button className="pill" onClick={() => step(-1)}>Previous planet</button>
              )}
              <button className="pill" onClick={() => focus(null)}>Back to overview</button>
              {journey && tourIndex(body.id) < tour.length - 1 && (
                <button className="pill" onClick={() => step(1)}>Next planet</button>
              )}
            </div>
            {journey && <small>Use the left and right arrow keys to travel</small>}
          </footer>
        </div>
      )}
    </>
  );
}
