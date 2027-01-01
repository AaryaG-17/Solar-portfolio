import type { PointerEvent } from 'react';
import type { Place } from '../data/bodies';

interface Props {
  place?: Place;
  onChange: (patch: Place) => void;
  resizable?: boolean;
  onDelete?: () => void;
}

// Drag bar shown above each text block in edit mode.
export default function EditHandle({ place, onChange, resizable, onDelete }: Props) {
  const drag = (e: PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    const start = { x: e.clientX, y: e.clientY };
    const from = { x: place?.x ?? 0, y: place?.y ?? 0 };
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (m) =>
      onChange({
        x: +(from.x + ((m.clientX - start.x) / window.innerWidth) * 100).toFixed(2),
        y: +(from.y + ((m.clientY - start.y) / window.innerHeight) * 100).toFixed(2),
      });
    el.onlostpointercapture = () => { el.onpointermove = null; };
  };
  const resize = (d: number) => onChange({ w: Math.min(60, Math.max(12, (place?.w ?? 26) + d)) });

  return (
    <span className="handle">
      <button className="grip" onPointerDown={drag}>✥ Drag</button>
      {resizable && (
        <>
          <button onClick={() => resize(-2)}>Narrower</button>
          <button onClick={() => resize(2)}>Wider</button>
        </>
      )}
      {onDelete && <button onClick={onDelete}>Delete</button>}
    </span>
  );
}
