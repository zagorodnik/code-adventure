import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as Uk from 'blockly/msg/uk';
import { javascriptGenerator, Order as JsOrder } from 'blockly/javascript';
import { pythonGenerator, Order as PyOrder } from 'blockly/python';

Blockly.setLocale(Uk as any);

const C = { move: '#2563eb', turn: '#7c3aed', act: '#16a34a', loop: '#ea580c', cond: '#0d9488', data: '#ca8a04', start: '#f59e0b' };
const COND = [['стіна попереду', 'WALL_AHEAD'], ['стіна ліворуч', 'WALL_LEFT'], ['стіна праворуч', 'WALL_RIGHT'], ['тут кристал', 'CRYSTAL']];

Blockly.common.defineBlocksWithJsonArray([
  { type: 'robot_start', message0: '▶ коли запущено', nextStatement: null, colour: C.start, tooltip: 'Програма починається тут' },
  { type: 'robot_move', message0: 'крок вперед', previousStatement: null, nextStatement: null, colour: C.move },
  { type: 'robot_turn_left', message0: 'поворот ліворуч ↺', previousStatement: null, nextStatement: null, colour: C.turn },
  { type: 'robot_turn_right', message0: 'поворот праворуч ↻', previousStatement: null, nextStatement: null, colour: C.turn },
  { type: 'robot_collect', message0: 'зібрати кристал 💎', previousStatement: null, nextStatement: null, colour: C.act },
  { type: 'robot_while_goal', message0: 'поки не на фініші %1 виконувати %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null, nextStatement: null, colour: C.loop },
  { type: 'robot_if', message0: 'якщо %1 %2 то %3', args0: [{ type: 'field_dropdown', name: 'COND', options: COND }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null, nextStatement: null, colour: C.cond },
  { type: 'robot_ifelse', message0: 'якщо %1 %2 то %3 інакше %4', args0: [{ type: 'field_dropdown', name: 'COND', options: COND }, { type: 'input_dummy' },
    { type: 'input_statement', name: 'DO' }, { type: 'input_statement', name: 'ELSE' }], previousStatement: null, nextStatement: null, colour: C.cond },
  { type: 'robot_crystals', message0: 'кристалів зібрано', output: 'Number', colour: C.data },
  { type: 'robot_sense', message0: '%1', args0: [{ type: 'field_dropdown', name: 'COND', options: COND }], output: 'Boolean', colour: C.cond },
]);

// ---------- JavaScript (executed) ----------
const JS_COND: Record<string, string> = { WALL_AHEAD: 'wallAhead()', WALL_LEFT: 'wallLeft()', WALL_RIGHT: 'wallRight()', CRYSTAL: 'crystalHere()' };
const js = javascriptGenerator.forBlock as any;
js.robot_start = () => '';
js.robot_move = () => 'move();\n';
js.robot_turn_left = () => 'turnLeft();\n';
js.robot_turn_right = () => 'turnRight();\n';
js.robot_collect = () => 'collect();\n';
js.robot_while_goal = (b: Blockly.Block, g: any) => `while (!atGoal()) {\n${g.statementToCode(b, 'DO')}}\n`;
js.robot_if = (b: Blockly.Block, g: any) => `if (${JS_COND[b.getFieldValue('COND')]}) {\n${g.statementToCode(b, 'DO')}}\n`;
js.robot_ifelse = (b: Blockly.Block, g: any) =>
  `if (${JS_COND[b.getFieldValue('COND')]}) {\n${g.statementToCode(b, 'DO')}} else {\n${g.statementToCode(b, 'ELSE')}}\n`;
js.robot_crystals = () => ['crystalsCollected()', JsOrder.FUNCTION_CALL];
js.robot_sense = (b: Blockly.Block) => [JS_COND[b.getFieldValue('COND')], JsOrder.FUNCTION_CALL];
javascriptGenerator.STATEMENT_PREFIX = 'highlightBlock(%1);\n';
javascriptGenerator.addReservedWords('highlightBlock,move,turnLeft,turnRight,collect,wallAhead,wallLeft,wallRight,crystalHere,atGoal,crystalsCollected');

// ---------- Python (shown to students) ----------
const PY_COND: Record<string, string> = { WALL_AHEAD: 'wall_ahead()', WALL_LEFT: 'wall_left()', WALL_RIGHT: 'wall_right()', CRYSTAL: 'crystal_here()' };
const py = pythonGenerator.forBlock as any;
const body = (b: Blockly.Block, g: any, n: string) => g.statementToCode(b, n) || g.PASS;
py.robot_start = () => '';
py.robot_move = () => 'move()\n';
py.robot_turn_left = () => 'turn_left()\n';
py.robot_turn_right = () => 'turn_right()\n';
py.robot_collect = () => 'collect()\n';
py.robot_while_goal = (b: Blockly.Block, g: any) => `while not at_goal():\n${body(b, g, 'DO')}`;
py.robot_if = (b: Blockly.Block, g: any) => `if ${PY_COND[b.getFieldValue('COND')]}:\n${body(b, g, 'DO')}`;
py.robot_ifelse = (b: Blockly.Block, g: any) => `if ${PY_COND[b.getFieldValue('COND')]}:\n${body(b, g, 'DO')}else:\n${body(b, g, 'ELSE')}`;
py.robot_crystals = () => ['crystals_collected()', PyOrder.FUNCTION_CALL];
py.robot_sense = (b: Blockly.Block) => [PY_COND[b.getFieldValue('COND')], PyOrder.FUNCTION_CALL];

// ---------- toolbox ----------
const num = (n: number) => ({ type: 'math_number', fields: { NUM: n } });
const ITEMS: Record<string, any> = {
  controls_repeat_ext: { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: { shadow: num(3) } } },
  controls_whileUntil: { kind: 'block', type: 'controls_whileUntil' },
  controls_until: { kind: 'block', type: 'controls_whileUntil', fields: { MODE: 'UNTIL' }, inputs: { BOOL: { block: { type: 'robot_sense', fields: { COND: 'WALL_AHEAD' } } } } },
  controls_for: { kind: 'block', type: 'controls_for', fields: { VAR: { name: 'i' } },
    inputs: { FROM: { shadow: num(1) }, TO: { shadow: num(4) }, BY: { shadow: num(1) } } },
  logic_compare: { kind: 'block', type: 'logic_compare', fields: { OP: 'LT' }, inputs: { B: { shadow: num(7) } } },
  math_number: { kind: 'block', type: 'math_number', fields: { NUM: 2 } },
};
const CATS: [string, string, string[]][] = [
  ['Рух', C.move, ['robot_move', 'robot_turn_left', 'robot_turn_right', 'robot_collect']],
  ['Цикли', C.loop, ['controls_repeat_ext', 'robot_while_goal', 'controls_whileUntil', 'controls_until', 'controls_for']],
  ['Умови', C.cond, ['robot_if', 'robot_ifelse', 'robot_sense', 'logic_compare']],
  ['Дані', C.data, ['robot_crystals', 'math_number']],
];
export function buildToolbox(allowed: string[]) {
  const item = (t: string) => ITEMS[t] || { kind: 'block', type: t };
  const cats = CATS.map(([name, colour, types]) => ({ name, colour, contents: types.filter(t => allowed.includes(t)).map(item) }))
    .filter(c => c.contents.length);
  const proc = allowed.includes('PROCEDURE');
  if (cats.length === 1 && !proc) return { kind: 'flyoutToolbox', contents: cats[0].contents };
  const out: any[] = cats.map(c => ({ kind: 'category', ...c }));
  if (proc || allowed.includes('controls_for')) out.push({ kind: 'category', name: 'Змінні', colour: '#a855f7', custom: 'VARIABLE' });
  if (proc) out.push({ kind: 'category', name: 'Команди', colour: '#db2777', custom: 'PROCEDURE' });
  return { kind: 'categoryToolbox', contents: out };
}

// ---------- program extraction ----------
const isProgramRoot = (b: Blockly.Block) => b.type === 'robot_start' || b.type.startsWith('procedures_def');
export function programBlocks(ws: Blockly.Workspace) {
  return ws.getTopBlocks(true).filter(isProgramRoot).flatMap(b => b.getDescendants(true))
    .filter(b => !b.isShadow() && b.type !== 'robot_start' && b.isEnabled());
}
function genCode(gen: any, ws: Blockly.Workspace) {
  gen.init(ws);
  let code = '';
  for (const b of ws.getTopBlocks(true).filter(isProgramRoot)) {
    const c = gen.blockToCode(b);
    code += Array.isArray(c) ? c[0] : (c || '');
  }
  return gen.finish(code);
}
export const toJs = (ws: Blockly.Workspace) => genCode(javascriptGenerator, ws);
export function toPython(ws: Blockly.Workspace) {
  const prefix = pythonGenerator.STATEMENT_PREFIX; pythonGenerator.STATEMENT_PREFIX = null;
  const code = genCode(pythonGenerator, ws)
    .replace(/^from numbers import Number\n+/m, '')
    .replace(/^\w+ = None\n/gm, '')
    .replace(/^[ \t]*# .*\n/gm, '')
    .replace(/(?:_[0-9A-F]{2})+/g, (m: string) => { try { return decodeURIComponent(m.replace(/_/g, '%')); } catch { return m; } })
    .replace(/\n{3,}/g, '\n\n');
  pythonGenerator.STATEMENT_PREFIX = prefix;
  return code.trim() || '# Склади програму з блоків';
}
export function analyze(ws: Blockly.Workspace) {
  const blocks = programBlocks(ws);
  const types = new Set(blocks.map(b => b.type));
  const defs = blocks.filter(b => b.type.startsWith('procedures_def'));
  const calls = blocks.filter(b => b.type.startsWith('procedures_call'));
  return {
    count: blocks.length,
    usedLoop: ['controls_repeat_ext', 'robot_while_goal', 'controls_whileUntil', 'controls_for'].some(t => types.has(t)),
    usedProcedure: defs.length > 0 && calls.length > 0,
    usedParam: defs.some(d => (((d as any).getProcedureDef?.() || [])[1] || (d as any).getVars?.() || []).length > 0) && calls.length > 0,
  };
}
export const START_XML = { blocks: { languageVersion: 0, blocks: [{ type: 'robot_start', x: 30, y: 30, deletable: false }] } };
