// Rewrites name, section and content of entries in src/data/bodies.ts. Used by the dev server only.
import ts from 'typescript';

const q = (v) => JSON.stringify(v);

function contentSource(c) {
  const lines = ['{', `      summary: ${q(c.summary)},`, '      items: [', ...c.items.map((i) => `        ${q(i)},`), '      ],'];
  if (c.extras?.length) lines.push('      extras: [', ...c.extras.map((x) => `        ${q(x)},`), '      ],');
  if (c.place && Object.keys(c.place).length) lines.push(`      place: ${q(c.place)},`);
  return [...lines, '    }'].join('\n');
}

export function writeBodies(source, docs) {
  const file = ts.createSourceFile('bodies.ts', source, ts.ScriptTarget.Latest, true);
  const edits = [];
  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = Object.fromEntries(
        node.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText(), p.initializer])
      );
      const doc = props.id && docs[props.id.text];
      if (doc && props.content) {
        for (const [key, text] of [['name', q(doc.name)], ['section', q(doc.section)], ['content', contentSource(doc)]]) {
          edits.push([props[key].getStart(), props[key].end, text]);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return edits.sort((a, b) => b[0] - a[0]).reduce((s, [from, to, text]) => s.slice(0, from) + text + s.slice(to), source);
}
