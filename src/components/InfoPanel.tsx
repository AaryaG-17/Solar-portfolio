import { bodyById } from '../data/bodies';
import { useStore } from '../store';

export default function InfoPanel() {
  const focusedId = useStore((s) => s.focusedId);
  const settled = useStore((s) => s.settled);
  const focus = useStore((s) => s.focus);

  const body = focusedId ? bodyById(focusedId) : undefined;
  if (!body || !settled) return null;

  return (
    <aside className="info-panel" key={body.id}>
      <p className="info-section">{body.section}</p>
      <h2>{body.name}</h2>
      <p>{body.content.summary}</p>
      {body.content.items.length > 0 && (
        <ul>
          {body.content.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <button className="back-button" onClick={() => focus(null)}>
        Back to overview
      </button>
    </aside>
  );
}
