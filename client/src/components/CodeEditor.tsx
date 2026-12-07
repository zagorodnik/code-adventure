import { useRef } from 'react';

const LH = 22; // line height px

/** Simple Python editor: line numbers, current-line highlight, Tab = 4 spaces, auto-indent after ":". */
export default function CodeEditor({ value, onChange, activeLine, errorLine }:
  { value: string; onChange: (v: string) => void; activeLine: number | null; errorLine: number | null }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = value.split('\n').length;
  function key(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    const t = e.currentTarget; const { selectionStart: a, selectionEnd: b } = t;
    const insert = (txt: string) => {
      const v = value.slice(0, a) + txt + value.slice(b); onChange(v);
      requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = a + txt.length; });
    };
    if (e.key === 'Tab') { e.preventDefault(); insert('    '); }
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = value.lastIndexOf('\n', a - 1) + 1; const line = value.slice(lineStart, a);
      const ind = (line.match(/^ */)?.[0] || '') + (/:\s*$/.test(line) ? '    ' : '');
      insert('\n' + ind);
    }
  }
  const marker = (n: number | null, cls: string) => n ? <div className={cls} style={{ top: 10 + (n - 1) * LH - (ta.current?.scrollTop || 0) }} /> : null;
  return (
    <div className="code-editor">
      <div className="gutter" ref={gutter}>{Array.from({ length: Math.max(lines, 20) }, (_, i) => <div key={i}>{i + 1}</div>)}</div>
      <div className="code-area">
        {marker(errorLine, 'line-mark err')}
        {marker(activeLine, 'line-mark active')}
        <textarea ref={ta} value={value} spellCheck={false} onKeyDown={key} onChange={e => onChange(e.target.value)}
          onScroll={e => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }} />
      </div>
    </div>
  );
}
