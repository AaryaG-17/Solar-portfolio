import { useEffect, useState } from 'react';
import { safeUrl } from '../richText';

const richHost = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('[data-rich]');

// Floating toolbar for the selected text (dev only).
export default function TextToolbar() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const update = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !richHost(sel.anchorNode)) return setPos(null);
      const r = sel.getRangeAt(0).getBoundingClientRect();
      setPos({ x: Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130), y: Math.max(r.top - 44, 8) });
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const run = (command: string, value?: string) => {
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
  };

  const resize = (delta: number) => {
    const node = window.getSelection()?.anchorNode;
    const el = node instanceof Element ? node : node?.parentElement;
    const host = richHost(node ?? null);
    if (!el || !host) return;
    const size = Math.min(72, Math.max(10, Math.round(parseFloat(getComputedStyle(el).fontSize)) + delta));
    run('fontSize', '7'); // marker, swapped for an exact pixel size below
    host.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement('span');
      span.style.fontSize = `${size}px`;
      span.append(...font.childNodes);
      span.querySelectorAll<HTMLElement>('span').forEach((s) => (s.style.fontSize = ''));
      font.replaceWith(span);
      window.getSelection()?.selectAllChildren(span);
    });
    host.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const link = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount) return;
    const range = sel.getRangeAt(0).cloneRange();
    const url = safeUrl(window.prompt('Link address') ?? '');
    if (!url) return;
    sel.removeAllRanges();
    sel.addRange(range);
    run('createLink', url);
  };

  if (!pos) return null;
  return (
    <div className="toolbar" style={{ left: pos.x, top: pos.y }} onMouseDown={(e) => e.preventDefault()}>
      <button title="Bold" onClick={() => run('bold')}><b>B</b></button>
      <button title="Italic" onClick={() => run('italic')}><i>I</i></button>
      <button title="Smaller text" onClick={() => resize(-2)}>A−</button>
      <button title="Larger text" onClick={() => resize(2)}>A+</button>
      <button onClick={link}>Link</button>
      <button onClick={() => run('unlink')}>Unlink</button>
    </div>
  );
}
