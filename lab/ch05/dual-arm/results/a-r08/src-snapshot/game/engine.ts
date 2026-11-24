/** 贪吃蛇核心引擎：纯函数实现，与渲染无关，方便测试与复用。 */

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  cols: number;
  rows: number;
  /** 蛇身坐标，蛇头在前 */
  snake: Cell[];
  /** 当前前进方向 */
  dir: Dir;
  food: Cell;
  score: number;
  over: boolean;
}

export const DIR_DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const INITIAL_LENGTH = 3;

export function isOppositeDir(a: Dir, b: Dir): boolean {
  return DIR_DELTA[a].x + DIR_DELTA[b].x === 0 && DIR_DELTA[a].y + DIR_DELTA[b].y === 0;
}

/** 创建一局新游戏，蛇初始位于棋盘中央、朝右。 */
export function createGame(cols = 20, rows = 20): GameState {
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  const snake: Cell[] = [];
  for (let i = 0; i < INITIAL_LENGTH; i += 1) {
    snake.push({ x: cx - i, y: cy });
  }
  return {
    cols,
    rows,
    snake,
    dir: "right",
    food: spawnFood(snake, cols, rows),
    score: 0,
    over: false,
  };
}

/** 在空白格子中随机生成食物；棋盘占满时返回越界坐标（视为通关）。 */
function spawnFood(snake: Cell[], cols: number, rows: number): Cell {
  const occupied = new Set(snake.map((c) => `${c.x},${c.y}`));
  const empty: Cell[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!occupied.has(`${x},${y}`)) empty.push({ x, y });
    }
  }
  if (empty.length === 0) return { x: -1, y: -1 };
  return empty[Math.floor(Math.random() * empty.length)];
}

/**
 * 按指定方向推进一步。
 * - 撞墙：立即结束，蛇头保持在棋盘内（不越界、不穿墙）。
 * - 撞自己（含反向撞向脖子）：立即结束。
 * - 吃到食物：+10 分、蛇身变长并生成新食物（不与蛇身重叠）。
 * 引擎不做“防反向”保护，由 UI 层的输入队列负责过滤。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const delta = DIR_DELTA[dir] ?? DIR_DELTA[state.dir];
  const head = state.snake[0];
  const next: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  if (next.x < 0 || next.x >= state.cols || next.y < 0 || next.y >= state.rows) {
    return { ...state, dir, over: true };
  }

  const eating = next.x === state.food.x && next.y === state.food.y;
  // 不进食时蛇尾会在同一帧让位，因此碰撞检测排除最后一节
  const blocked = state.snake.slice(0, state.snake.length - (eating ? 0 : 1));
  if (blocked.some((c) => c.x === next.x && c.y === next.y)) {
    return { ...state, dir, over: true };
  }

  const snake = [next, ...state.snake];
  if (!eating) snake.pop();

  return {
    ...state,
    snake,
    dir,
    food: eating ? spawnFood(snake, state.cols, state.rows) : state.food,
    score: eating ? state.score + 10 : state.score,
    over: false,
  };
}
