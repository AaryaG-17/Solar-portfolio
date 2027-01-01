import { useState } from 'react';
import { useEditor } from '../editor';
import { plain } from '../richText';
import { bodies } from '../data/bodies';
import { useStore } from '../store';

export default function SideMenu() {
  const menuOpen = useStore((s) => s.menuOpen);
  const toggleMenu = useStore((s) => s.toggleMenu);
  const focusedId = useStore((s) => s.focusedId);
  const focus = useStore((s) => s.focus);

  const docs = useEditor((s) => s.docs);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const item = (id: string, depth: number) => {
    const b = bodies.find((x) => x.id === id)!;
    return (
      <button
        className={`menu-item${focusedId === id ? ' active' : ''}`}
        style={{ paddingLeft: 12 + depth * 20 }}
        onClick={() => focus(id)}
      >
        <span className="menu-name">{plain(docs[id].name)}</span>
        <span className="menu-section">{plain(docs[id].section)}</span>
      </button>
    );
  };

  const planets = bodies
    .filter((b) => b.parent === 'sun')
    .map((planet) => {
      const moons = bodies.filter((b) => b.parent === planet.id);
      const open = expanded[planet.id] ?? moons.some((m) => m.id === focusedId);
      return (
        <div key={planet.id}>
          <div className="menu-row">
            {item(planet.id, 0)}
            {moons.length > 0 && (
              <button
                className={`menu-expand${open ? ' open' : ''}`}
                aria-expanded={open}
                aria-label={`${open ? 'Hide' : 'Show'} moons of ${plain(docs[planet.id].name)}`}
                onClick={() => setExpanded((e) => ({ ...e, [planet.id]: !open }))}
              >
                ▾
              </button>
            )}
          </div>
          {open && moons.map((m) => <div key={m.id}>{item(m.id, 1)}</div>)}
        </div>
      );
    });

  const sun = bodies.find((b) => b.id === 'sun')!;

  return (
    <>
      <button className="menu-toggle" onClick={toggleMenu}>
        {menuOpen ? 'Hide menu' : 'Menu'}
      </button>
      <nav className={`side-menu${menuOpen ? ' open' : ''}`}>
        <button className="menu-item" onClick={() => focus(null)}>
          <span className="menu-name">Overview</span>
        </button>
        <button
          className={`menu-item${focusedId === 'sun' ? ' active' : ''}`}
          onClick={() => focus('sun')}
        >
          <span className="menu-name">{sun.name}</span>
          <span className="menu-section">{sun.section}</span>
        </button>
        {planets}
        <p className="menu-hint">Drag to rotate · Right-drag or two fingers to pan · Scroll to zoom</p>
      </nav>
    </>
  );
}
