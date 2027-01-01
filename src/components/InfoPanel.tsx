import { useEffect, useState, type CSSProperties } from 'react';
import EditHandle from './EditHandle';
import Rich from './Rich';
import TextToolbar from './TextToolbar';
import { toHtml } from '../richText';
import { useEditor, type Doc } from '../editor';
import { bodyById, type Block, type Extra, type Place } from '../data/bodies';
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

  const { docs, status, update, save, editing, toggle } = useEditor();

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
    if (!import.meta.env.DEV) return;
    const onSave = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    };
    window.addEventListener('keydown', onSave);
    return () => window.removeEventListener('keydown', onSave);
  }, [save]);

  useEffect(() => {
    if (!journey) return;
    const onKey = (e: KeyboardEvent) => {
      // Arrow keys move the text cursor while typing.
      if (e.target instanceof HTMLElement && e.target.isContentEditable) return;
      if (e.key === 'Escape') { focus(null); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [journey, step, focus]);

  const body = shown ? bodyById(shown) : undefined;
  const doc = shown ? docs[shown] : undefined;
  const dev = import.meta.env.DEV;
  const edit = dev && editing;

  const style = (p?: Place) =>
    ({ '--x': `${p?.x ?? 0}vw`, '--y': `${p?.y ?? 0}vh`, ...(p?.w && { '--w': `${p.w}vw` }) }) as CSSProperties;

  const change = (patch: Partial<Doc>) => shown && update(shown, patch);
  const extras = doc?.extras ?? [];
  const patchExtra = (id: string, patch: Partial<Extra>) =>
    change({ extras: extras.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const handle = (block: Block, onDelete?: () => void) =>
    edit && (
      <EditHandle
        place={doc?.place?.[block]}
        resizable={block !== 'top'}
        onDelete={onDelete}
        onChange={(p) => change({ place: { ...doc?.place, [block]: { ...doc?.place?.[block], ...p } } })}
      />
    );

  return (
    <>
      {!focusedId && (
        <button className="pill journey-start" onClick={startJourney}>
          Start the journey
        </button>
      )}
      {/* Editing tools exist only while running npm run dev. */}
      {dev && (focusedId || status) && (
        <div className="editbar">
          {body && doc && (
            <button className="pill" onClick={toggle}>{editing ? 'Done' : 'Edit'}</button>
          )}
          {edit && body && doc && (
            <>
              <button className="pill" onClick={() => change({ extras: [...extras, { id: String(Date.now()), text: '' }] })}>
                Add section
              </button>
              {!doc.summary && <button className="pill" onClick={() => change({ summary: 'New text' })}>Add left text</button>}
              {!doc.items.length && <button className="pill" onClick={() => change({ items: ['New text'] })}>Add right text</button>}
            </>
          )}
          {(edit || status === 'Unsaved changes') && <button className="pill" onClick={save}>Save</button>}
          <span>{status}</span>
        </div>
      )}
      {edit && <TextToolbar />}
      {body && doc && (
        <div key={body.id} data-body={body.id} className={`surround${visible ? ' visible' : ''}${menuOpen ? ' with-menu' : ''}${edit ? ' editable' : ''}`}>
          <header className="edge edge-top" style={style(doc.place?.top)}>
            {handle('top')}
            <Rich className="title" label="Name" singleLine value={doc.name} onChange={(name) => change({ name })} />
            <Rich className="subtitle" label="Section" singleLine value={doc.section} onChange={(section) => change({ section })} />
          </header>
          {doc.summary && (
            <div className="edge edge-left" style={style(doc.place?.left)}>
              {handle('left', () => change({ summary: '' }))}
              <Rich label="Left text" value={doc.summary} onChange={(summary) => change({ summary })} />
            </div>
          )}
          <div className={`edge edge-right${doc.items.length ? '' : ' phone'}`} style={style(doc.place?.right)}>
            {doc.items.length > 0 && (
              <>
                {handle('right', () => change({ items: [] }))}
                {/* One line in the editor is one paragraph. */}
                <Rich className="paragraphs" label="Right text" value={doc.items.join('\n')} onChange={(v) => change({ items: v.trim() ? v.split('\n') : [] })} />
              </>
            )}
            {/* Phones have no room to position extra boxes, so they are listed here. */}
            {extras.map((x) => <div key={x.id} className="phone-only" dangerouslySetInnerHTML={{ __html: toHtml(x.text) }} />)}
          </div>
          {extras.filter((x) => edit || x.text.trim()).map((x) => (
            <div key={x.id} className="edge edge-extra" style={style(x)}>
              {edit && (
                <EditHandle place={x} resizable onChange={(p) => patchExtra(x.id, p)} onDelete={() => change({ extras: extras.filter((o) => o.id !== x.id) })} />
              )}
              <Rich label="Extra section" value={x.text} onChange={(text) => patchExtra(x.id, { text })} />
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
