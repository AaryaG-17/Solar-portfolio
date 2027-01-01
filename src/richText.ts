// Small, safe markup: **bold**, __italic__, [label](url), {size:text}.
const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const safeUrl = (url: string) => {
  const u = url.trim();
  if (/^(https?:|mailto:)/i.test(u)) return u;
  return /^[\w-]+(\.[\w-]+)+/.test(u) ? `https://${u}` : '';
};

export function toHtml(markup: string): string {
  const links: string[] = [];
  let html = escape(markup).replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (all, label, url) => {
    const href = safeUrl(url);
    if (!href) return all;
    links.push(href);
    return `<a data-link="${links.length - 1}">${label}</a>`;
  });
  html = html.replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/__([\s\S]+?)__/g, '<i>$1</i>');
  for (let before = ''; before !== html; ) {
    before = html;
    html = html.replace(/\{(\d{1,2}):([^{}]*)\}/g, '<span style="font-size:$1px">$2</span>');
  }
  return html
    .replace(/<a data-link="(\d+)">/g, (_, i) => `<a href="${links[+i]}" target="_blank" rel="noopener noreferrer">`)
    .replace(/\n/g, '<br>');
}

// Reads an edited element back into markup.
export function fromDom(node: Node, on = { b: false, i: false }): string {
  let out = '';
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) out += child.textContent?.replace(/\u00a0/g, ' ') ?? '';
    if (!(child instanceof HTMLElement)) return;
    const tag = child.tagName;
    if (tag === 'BR') { out += '\n'; return; }
    const b = !on.b && (tag === 'B' || tag === 'STRONG' || child.style.fontWeight === 'bold');
    const i = !on.i && (tag === 'I' || tag === 'EM' || child.style.fontStyle === 'italic');
    let text = fromDom(child, { b: on.b || b, i: on.i || i });
    if (text.trim()) {
      if (i) text = `__${text}__`;
      if (b) text = `**${text}**`;
      const size = parseInt(child.style.fontSize, 10);
      if (size) text = `{${size}:${text}}`;
      const href = child.getAttribute('href');
      if (tag === 'A' && href) text = `[${text}](${href})`;
    }
    if ((tag === 'DIV' || tag === 'P') && out && !out.endsWith('\n')) out += '\n';
    out += text;
  });
  return out;
}

export const plain = (markup: string) => {
  const el = document.createElement('div');
  el.innerHTML = toHtml(markup);
  return el.textContent ?? '';
};
