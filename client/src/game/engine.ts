import Interpreter from 'js-interpreter';
import { World } from './sim';

export type Action = { kind: 'move' | 'turn' | 'collect'; blockId: string | null };
const MAX_STEPS = 500_000, MAX_ACTIONS = 400;

/** Runs student JS code against a World, one robot action at a time. */
export class Engine {
  private it: any; private pending: Action | null = null; private steps = 0; private actions = 0;
  lastBlock: string | null = null; done = false; errorText = '';
  constructor(code: string, public world: World) {
    const w = world;
    const act = (kind: Action['kind'], fn: () => void) => () => { fn(); this.actions++; this.pending = { kind, blockId: this.lastBlock }; };
    this.it = new (Interpreter as any)(code, (ip: any, g: any) => {
      const nat = (name: string, f: (...a: any[]) => any) => ip.setProperty(g, name, ip.createNativeFunction(f));
      nat('move', act('move', () => w.move()));
      nat('turnLeft', act('turn', () => w.turnLeft()));
      nat('turnRight', act('turn', () => w.turnRight()));
      nat('collect', act('collect', () => w.collect()));
      nat('wallAhead', () => w.wallAhead());
      nat('wallLeft', () => w.wallLeft());
      nat('wallRight', () => w.wallRight());
      nat('crystalHere', () => w.crystalHere());
      nat('atGoal', () => w.atGoal());
      nat('crystalsCollected', () => w.collected);
      nat('highlightBlock', (id: any) => { this.lastBlock = String(id); });
      nat('highlightLine', (n: any) => { this.lastBlock = 'L' + n; });
      // Python names (grades 10–11)
      nat('turn_left', act('turn', () => w.turnLeft()));
      nat('turn_right', act('turn', () => w.turnRight()));
      nat('wall_ahead', () => w.wallAhead());
      nat('wall_left', () => w.wallLeft());
      nat('wall_right', () => w.wallRight());
      nat('crystal_here', () => w.crystalHere());
      nat('at_goal', () => w.atGoal());
      nat('crystals_collected', () => w.collected);
      nat('print', () => undefined);
    });
  }
  /** Executes until the next robot action. Returns it, or null when the program has ended. */
  next(): Action | null {
    if (this.done) return null;
    this.pending = null;
    try {
      while (!this.pending) {
        if (++this.steps > MAX_STEPS) { this.world.error ??= 'infinite'; this.done = true; return null; }
        if (!this.it.step()) { this.done = true; return null; }
      }
    } catch (e: any) { this.errorText = String(e?.message || e); this.world.error ??= 'runtime'; this.done = true; return null; }
    if (this.actions > MAX_ACTIONS && !this.world.stopped) this.world.error = 'infinite';
    if (this.world.stopped) this.done = true;
    return this.pending;
  }
  runToEnd() { while (this.next()); return this.world.finish(); }
}
