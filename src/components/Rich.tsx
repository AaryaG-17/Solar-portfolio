import { useLayoutEffect, useRef, type ClipboardEvent, type MouseEvent } from 'react';
import { useEditor } from '../editor';
import { fromDom, toHtml } from '../richText';

interface Props {
  value: string;
  onChange: (value: string) => void;
  label: string;
  className?: string;
  singleLine?: boolean;
}

// Formatted text that can be typed into directly in edit mode.
export default function Rich({ value, onChange, label, className = '', singleLine }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const editable = useEditor((s) => s.editing); // only the dev-only Edit button turns this on

  // Only rewrite the DOM when the value changed elsewhere, so the cursor stays put.
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!el.innerHTML || fromDom(el) !== value) el.innerHTML = toHtml(value);
  }, [value]);

  const paste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, singleLine ? text.replace(/\s+/g, ' ') : text);
  };
  // While editing, Ctrl or Cmd + click follows a link.
  const click = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest('a');
    if (editable && link && (e.ctrlKey || e.metaKey)) window.open(link.href, '_blank', 'noopener');
  };

  return (
    <div
      ref={ref}
      className={`rich ${className}`}
      data-rich
      contentEditable={editable}
      suppressContentEditableWarning
      role={editable ? 'textbox' : undefined}
      aria-label={editable ? label : undefined}
      onInput={(e) => onChange(fromDom(e.currentTarget))}
      onKeyDown={(e) => { if (singleLine && e.key === 'Enter') e.preventDefault(); }}
      onPaste={paste}
      onClick={click}
    />
  );
}
