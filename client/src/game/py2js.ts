/**
 * Minimal Python → JavaScript translator for the robot subset used in grades 10–11.
 * Supports: def/return, for … in range(…), while, if/elif/else, pass, break, continue,
 * assignments (=, +=, -=, *=), calls, and/or/not, True/False, comparisons, arithmetic.
 */
export class PySyntaxError extends Error { constructor(public line: number, msg: string) { super(msg); } }

const KW = new Set(['def', 'for', 'while', 'if', 'elif', 'else', 'return', 'pass', 'break', 'continue', 'in', 'and', 'or', 'not', 'True', 'False', 'None', 'range']);

function expr(e: string, line: number): string {
  if (/["']/.test(e)) throw new PySyntaxError(line, 'Рядки тексту в цьому рівні не потрібні.');
  if (/[;{}]/.test(e)) throw new PySyntaxError(line, 'Невідомий символ. Перевір рядок.');
  let out = e
    .replace(/\bnot\s+/g, '!').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||')
    .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
    .replace(/([\w.]+|\([^()]*\))\s*\/\/\s*([\w.]+|\([^()]*\))/g, 'Math.floor($1 / $2)');
  const opens = (out.match(/\(/g) || []).length, closes = (out.match(/\)/g) || []).length;
  if (opens !== closes) throw new PySyntaxError(line, 'Не збігається кількість дужок ( і ).');
  return out;
}

export function translate(src: string): string {
  const lines = src.replace(/\t/g, '    ').split('\n');
  const out: string[] = [];
  const stack: { indent: number; kind: string }[] = [{ indent: 0, kind: 'root' }];
  let expectIndent = false; let lastHeader = '';
  const close = (indent: number, n: number) => {
    while (stack.length > 1 && indent < stack[stack.length - 1].indent) { stack.pop(); out.push('}'); }
    if (indent !== stack[stack.length - 1].indent) throw new PySyntaxError(n, 'Неправильний відступ.');
  };
  lines.forEach((raw, i) => {
    const n = i + 1;
    const code = raw.replace(/#.*$/, '').trimEnd();
    if (!code.trim()) return;
    const indent = code.length - code.trimStart().length;
    const s = code.trim();
    if (expectIndent) {
      if (indent <= stack[stack.length - 1].indent) throw new PySyntaxError(n, `Після «${lastHeader}» потрібен відступ (4 пробіли).`);
      stack.push({ indent, kind: lastHeader }); expectIndent = false;
    } else {
      const isElse = /^(elif\b|else\s*:)/.test(s);
      close(indent, n);
      if (isElse) {
        // the matching "if" block has just been closed: reopen the chain
        if (out[out.length - 1] !== '}') throw new PySyntaxError(n, '«elif/else» має йти одразу після блоку «if».');
        out.pop();
      }
    }
    const hl = `highlightLine(${n});`;
    let m: RegExpMatchArray | null;
    const header = (js: string, kind: string) => { out.push(js + ' {'); expectIndent = true; lastHeader = kind; };
    if (/^(def|for|while|if|elif|else)\b/.test(s) && !/:\s*$/.test(s)) throw new PySyntaxError(n, 'Не вистачає двокрапки «:» в кінці рядка.');
    if (/:\s*$/.test(s) && !/^(def|for|while|if|elif|else)\b/.test(s)) throw new PySyntaxError(n, 'Незрозуміла команда з двокрапкою.');
    if ((m = s.match(/^def\s+([A-Za-zА-Яа-яІіЇїЄєҐґ_]\w*)\s*\(([^)]*)\)\s*:$/u))) {
      const args = m[2].split(',').map(a => a.trim()).filter(Boolean);
      header(`function ${m[1]}(${args.join(', ')})`, 'def');
    } else if ((m = s.match(/^for\s+(\w+)\s+in\s+range\s*\((.*)\)\s*:$/u))) {
      const a = m[2].split(',').map(x => expr(x.trim(), n));
      const [from, to, step] = a.length === 1 ? ['0', a[0], '1'] : a.length === 2 ? [a[0], a[1], '1'] : a;
      out.push(hl); header(`for (var ${m[1]} = ${from}; (${step}) > 0 ? ${m[1]} < ${to} : ${m[1]} > ${to}; ${m[1]} += ${step})`, 'for');
    } else if ((m = s.match(/^while\s+(.+):$/u))) { out.push(hl); header(`while (${expr(m[1], n)})`, 'while'); }
    else if ((m = s.match(/^if\s+(.+):$/u))) { out.push(hl); header(`if (${expr(m[1], n)})`, 'if'); }
    else if ((m = s.match(/^elif\s+(.+):$/u))) { header(`} else if (${expr(m[1], n)})`, 'elif'); }
    else if (/^else\s*:$/.test(s)) { header('} else', 'else'); }
    else if (s === 'pass') out.push(hl);
    else if (s === 'break' || s === 'continue') out.push(hl, s + ';');
    else if ((m = s.match(/^return\b\s*(.*)$/))) out.push(hl, `return ${m[1] ? expr(m[1], n) : ''};`);
    else if ((m = s.match(/^([A-Za-z_]\w*)\s*([+\-*]?=)\s*(.+)$/)) && !s.includes('==')) {
      if (KW.has(m[1])) throw new PySyntaxError(n, `«${m[1]}» — службове слово.`);
      out.push(hl, m[2] === '=' ? `var ${m[1]} = ${expr(m[3], n)};` : `${m[1]} ${m[2]} ${expr(m[3], n)};`);
    } else if (/^[\wА-Яа-яІіЇїЄєҐґ]+\s*\(.*\)$/u.test(s)) {
      out.push(hl, expr(s, n) + ';');
    } else if (/^\w+$/.test(s) && !KW.has(s)) {
      throw new PySyntaxError(n, `Не вистачає дужок: можливо, ${s}()?`);
    } else throw new PySyntaxError(n, 'Незрозумілий рядок. Перевір написання.');
  });
  if (expectIndent) throw new PySyntaxError(lines.length, 'Блок після двокрапки порожній. Додай команди з відступом.');
  while (stack.length > 1) { stack.pop(); out.push('}'); }
  return out.join('\n');
}

/** number of meaningful lines (not empty, not comments) — used for stars */
export const countLines = (src: string) => src.split('\n').filter(l => l.replace(/#.*$/, '').trim()).length;
