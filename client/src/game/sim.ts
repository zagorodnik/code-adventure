export type Dir = 'N' | 'E' | 'S' | 'W';
export interface LevelMap { rows: string[]; dir: Dir }
export interface Goal { reach: boolean; crystals: 'all' | number; atEnd?: boolean }
export interface Level {
  id: string; grade: number; order: number; title: string; concept: string; description: string;
  maps: LevelMap[]; goal: Goal; toolbox: string[]; optimal: number; showPython?: boolean;
  require?: string[]; tip?: string; bestStars?: number; mode?: 'blocks' | 'python'; starter?: string;
}
export type ErrorCode = 'crash' | 'no_crystal' | 'not_reached' | 'crystals_left' | 'wrong_crystals' | 'infinite' | 'missing_block' | 'runtime';
export interface State { r: number; c: number; dir: Dir; crystals: string[]; collected: number }

const DV: Record<Dir, [number, number]> = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };
const LEFT: Record<Dir, Dir> = { N: 'W', W: 'S', S: 'E', E: 'N' };
const RIGHT: Record<Dir, Dir> = { N: 'E', E: 'S', S: 'W', W: 'N' };

export class World {
  h: number; w: number; walls = new Set<string>(); flag: [number, number] | null = null;
  r = 0; c = 0; dir: Dir; crystals = new Set<string>(); totalCrystals = 0; collected = 0;
  won = false; error: ErrorCode | null = null;
  constructor(public map: LevelMap, public goal: Goal) {
    this.h = map.rows.length; this.w = map.rows[0].length; this.dir = map.dir;
    map.rows.forEach((row, r) => [...row].forEach((ch, c) => {
      const k = `${r},${c}`;
      if (ch === '#') this.walls.add(k);
      if (ch === '*' || ch === 'Q') this.crystals.add(k);
      if (ch === 'R' || ch === 'Q') { this.r = r; this.c = c; }
      if (ch === 'F') this.flag = [r, c];
    }));
    this.totalCrystals = this.crystals.size;
  }
  isWall(r: number, c: number) { return r < 0 || c < 0 || r >= this.h || c >= this.w || this.walls.has(`${r},${c}`); }
  private ahead(d: Dir) { return [this.r + DV[d][0], this.c + DV[d][1]] as const; }
  wallAhead() { return this.isWall(...this.ahead(this.dir)); }
  wallLeft() { return this.isWall(...this.ahead(LEFT[this.dir])); }
  wallRight() { return this.isWall(...this.ahead(RIGHT[this.dir])); }
  crystalHere() { return this.crystals.has(`${this.r},${this.c}`); }
  atGoal() { return !!this.flag && this.flag[0] === this.r && this.flag[1] === this.c; }
  crystalsOk() { return this.goal.crystals === 'all' ? this.crystals.size === 0 : this.collected === this.goal.crystals; }
  private checkWin() {
    if (this.goal.atEnd) return;
    if (this.goal.reach ? this.atGoal() && this.crystalsOk() : this.goal.crystals === 'all' && this.crystals.size === 0) this.won = true;
  }
  move() {
    const [r, c] = this.ahead(this.dir);
    if (this.isWall(r, c)) { this.error = 'crash'; return; }
    this.r = r; this.c = c; this.checkWin();
  }
  turnLeft() { this.dir = LEFT[this.dir]; }
  turnRight() { this.dir = RIGHT[this.dir]; }
  collect() {
    const k = `${this.r},${this.c}`;
    if (!this.crystals.has(k)) { this.error = 'no_crystal'; return; }
    this.crystals.delete(k); this.collected++; this.checkWin();
  }
  get stopped() { return this.won || !!this.error; }
  /** evaluate after the program has finished */
  finish(): { success: boolean; error?: ErrorCode } {
    if (this.won) return { success: true };
    if (this.error) return { success: false, error: this.error };
    if (this.goal.reach) {
      if (this.goal.atEnd && this.atGoal() && this.crystalsOk()) return { success: true };
      return { success: false, error: this.atGoal() ? 'crystals_left' : 'not_reached' };
    }
    if (this.crystalsOk()) return { success: true };
    return { success: false, error: this.goal.crystals === 'all' ? 'crystals_left' : 'wrong_crystals' };
  }
  state(): State { return { r: this.r, c: this.c, dir: this.dir, crystals: [...this.crystals], collected: this.collected }; }
}

export const ERROR_TEXT: Record<ErrorCode, string> = {
  crash: 'Робот врізався у стіну. Подивись покроково, на якому кроці це сталося.',
  no_crystal: 'Тут немає кристала. Команду «зібрати кристал» треба виконувати, стоячи на кристалі.',
  not_reached: 'Програма закінчилась, а робот не на прапорці.',
  crystals_left: 'Зібрано ще не всі кристали.',
  wrong_crystals: 'Кількість зібраних кристалів не та, що потрібно.',
  infinite: 'Схоже, програма не закінчується (нескінченний цикл). Перевір умову циклу.',
  missing_block: 'У цьому рівні треба використати власну команду (процедуру).',
  runtime: 'Помилка у програмі. Перевір, чи всі блоки заповнені.',
};
