import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const PATTERN = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;

/**
 * Merender teks yang memuat rumus berdelimiter $...$ (inline) dan $$...$$ (blok) memakai KaTeX,
 * sama seperti auto-render pada desain Stitch. Hanya untuk string internal aplikasi
 * (jangan menyalurkan input pengguna ke komponen ini).
 */
export default function MathText({ children }) {
  const parts = useMemo(() => {
    const text = String(children ?? '');
    const out = [];
    let last = 0;
    let match;
    PATTERN.lastIndex = 0;
    while ((match = PATTERN.exec(text))) {
      if (match.index > last) out.push({ kind: 'text', value: text.slice(last, match.index) });
      const display = match[1] !== undefined;
      out.push({
        kind: 'math',
        html: katex.renderToString((match[1] ?? match[2]).trim(), { displayMode: display, throwOnError: false }),
      });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
    return out;
  }, [children]);

  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'text' ? <span key={i}>{p.value}</span> : <span key={i} dangerouslySetInnerHTML={{ __html: p.html }} />
      )}
    </>
  );
}
