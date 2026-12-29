import { bodies } from '../data/bodies';
import { useStore } from '../store';

export default function SideMenu() {
  const menuOpen = useStore((s) => s.menuOpen);
  const toggleMenu = useStore((s) => s.toggleMenu);
  const focusedId = useStore((s) => s.focusedId);
  const focus = useStore((s) => s.focus);

  const renderTree = (parentId: string, depth: number): JSX.Element[] =>
    bodies
      .filter((b) => b.parent === parentId)
      .map((b) => (
        <div key={b.id}>
          <button
            className={`menu-item${focusedId === b.id ? ' active' : ''}`}
            style={{ paddingLeft: 16 + depth * 16 }}
            onClick={() => focus(b.id)}
          >
            <span className="menu-name">{b.name}</span>
            <span className="menu-section">{b.section}</span>
          </button>
          {renderTree(b.id, depth + 1)}
        </div>
      ));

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
        {renderTree('sun', 0)}
        <p className="menu-hint">Drag to rotate · Right-drag or two fingers to pan · Scroll to zoom</p>
      </nav>
    </>
  );
}
