/**
 * src/game/engine.ts — 贪吃蛇核心引擎
 *
 * 对外契约（见 task-spec.md）：
 * - createGame(width, height)：创建初始状态
 * - step(state, dir)：推进一步，原地修改并返回原状态
 * - 状态字段逐字为 snake / dir / food / score / over，
 *   因此棋盘尺寸不进入状态对象，改由 WeakMap 关联到状态实例。
 */

export type Cell = { x: number; y: number };
export type Dir = "up" | "down" | "left" | "right";

export interface GameState {
  /** 蛇身坐标，下标 0 为蛇头 */
  snake: Cell[];
  /** 当前方向 */
  dir: Dir;
  /** 食物坐标 */
  food: Cell;
  /** 分数 */
  score: number;
  /** 结束标志 */
  over: boolean;
}

interface Board {
  width: number;
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** 每个状态对象对应的棋盘边界（不污染对外的状态字段） */
const boards = new WeakMap<GameState, Board>();

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/** 在界内且不与 occupied 重叠的格子中随机取一格；无空格返回 null */
function randomFreeCell(width: number, height: number, occupied: Cell[]): Cell | null {
  const taken = new Set(occupied.map((cell) => `${cell.x},${cell.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!taken.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) {
    return null;
  }
  return free[Math.floor(Math.random() * free.length)];
}

/** 创建初始状态：2 节蛇身四邻接、食物在界内不压蛇、score=0、over=false */
export function createGame(width: number, height: number): GameState {
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  // 优先水平放蛇（头在右、颈在左，行进方向 right）；棋盘过窄时退化为竖直放置
  const horizontal = width >= 2;
  const snake: Cell[] = horizontal
    ? [
        { x: cx, y: cy },
        { x: cx - 1, y: cy },
      ]
    : [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
      ];
  const dir: Dir = horizontal ? "right" : "down";

  const state: GameState = {
    snake,
    dir,
    food: { x: 0, y: 0 },
    score: 0,
    over: false,
  };
  boards.set(state, { width, height });

  const food = randomFreeCell(width, height, snake);
  if (food !== null) {
    state.food = food;
  }
  return state;
}

/**
 * 推进一步：
 * - 撞墙：当步判负，蛇头原地不出界（满足「不穿墙」）；
 * - 撞身：无「反向输入忽略」豁免，撞到即结束（含开局朝第二节推进）；
 * - 吃到食物：score 恰好 +10，蛇身增长一节并生成不压蛇、不出界的新食物。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) {
    return state;
  }

  const board = boards.get(state);
  const head = state.snake[0];
  const delta = DELTA[dir];
  const next: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  state.dir = dir;

  // 行为1/行为4：越界当步结束，且不把越界坐标写入蛇头（原地判负）
  const hitWall =
    board === undefined ||
    next.x < 0 ||
    next.x >= board.width ||
    next.y < 0 ||
    next.y >= board.height;
  if (hitWall) {
    state.over = true;
    return state;
  }

  // 行为2：撞到身体即结束，无论该方向是否与当前行进相反（先判撞再移动）
  const hitBody = state.snake.slice(1).some((cell) => sameCell(cell, next));
  if (hitBody) {
    state.over = true;
    return state;
  }

  state.snake.unshift(next);

  if (sameCell(next, state.food)) {
    // 行为3：吃到食物当步 +10 并生成新食物
    state.score += 10;
    if (board === undefined) {
      state.over = true;
    } else {
      const food = randomFreeCell(board.width, board.height, state.snake);
      if (food === null) {
        // 棋盘已被蛇身填满，无处置食，视为游戏完成结束
        state.over = true;
      } else {
        state.food = food;
      }
    }
  } else {
    state.snake.pop();
  }

  return state;
}
