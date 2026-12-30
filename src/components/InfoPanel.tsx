import { useEffect, useState } from 'react';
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
      if (e.key === 'Escape') { focus(null); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [journey, step, focus]);

  const body = shown ? bodyById(shown) : undefined;

  return (
    <>
      {!focusedId && (
        <button className="pill journey-start" onClick={startJourney}>
          Start the journey
        </button>
      )}
      {body && (
        <div className={`surround${visible ? ' visible' : ''}${menuOpen ? ' with-menu' : ''}`} aria-live="polite">
          <header className="edge edge-top">
            <h2>{body.name}</h2>
            <p>{body.section}</p>
          </header>
          <p className="edge edge-left">{body.content.summary}</p>
          <ul className="edge edge-right">
            {body.content.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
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
