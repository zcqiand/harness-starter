/**
 * 贪吃蛇核心引擎（纯函数、无 DOM 依赖）
 *
 * 契约：
 * - createGame(width, height) 返回初始状态
 * - step(state, dir) 返回推进后的新状态（不修改入参）
 */
export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  width: number;
  height: number;
  /** snake[0] 为蛇头 */
  snake: Cell[];
  dir: Dir;
  food: Cell;
  score: number;
  over: boolean;
  /** 蛇填满整个棋盘 */
  won: boolean;
  /** 已推进的步数 */
  tick: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const INITIAL_LENGTH = 3;
export const FOOD_SCORE = 10;

function randomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

/** 在空白格中随机挑一个作为食物；棋盘被填满时返回 { -1, -1 } */
function randomFood(state: GameState): Cell {
  const occupied = new Set(state.snake.map((c) => `${c.x},${c.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < state.height; y += 1) {
    for (let x = 0; x < state.width; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: -1, y: -1 };
  return free[randomInt(free.length)];
}

export function createGame(width = 20, height = 20): GameState {
  const w = Math.max(2, Math.floor(width));
  const h = Math.max(2, Math.floor(height));
  const len = Math.min(INITIAL_LENGTH, w);

  // 蛇头尽量居中，同时保证蛇身完整落在棋盘内
  const headX = Math.max(len - 1, Math.min(Math.floor(w / 2), w - 1));
  const headY = Math.max(0, Math.min(Math.floor(h / 2), h - 1));
  const snake: Cell[] = Array.from({ length: len }, (_, i) => ({
    x: headX - i,
    y: headY,
  }));

  const state: GameState = {
    width: w,
    height: h,
    snake,
    dir: "right",
    food: { x: -1, y: -1 },
    score: 0,
    over: false,
    won: false,
    tick: 0,
  };
  state.food = randomFood(state);
  return state;
}

/**
 * 推进一步。
 * @param state 当前状态
 * @param dir 本次移动方向；省略时沿用当前方向
 */
export function step(state: GameState, dir?: Dir | null): GameState {
  if (state.over) return state;

  const nextDir: Dir = dir && DELTA[dir] ? dir : state.dir;
  const head = state.snake[0];
  const delta = DELTA[nextDir];
  const nx = head.x + delta.x;
  const ny = head.y + delta.y;

  // 撞墙
  if (nx < 0 || nx >= state.width || ny < 0 || ny >= state.height) {
    return { ...state, dir: nextDir, over: true };
  }

  const eating = state.food.x === nx && state.food.y === ny;
  // 吃到食物时蛇尾不动，整条蛇都算障碍；否则蛇尾会让开
  const body = eating ? state.snake : state.snake.slice(0, -1);
  if (body.some((c) => c.x === nx && c.y === ny)) {
    return { ...state, dir: nextDir, over: true };
  }

  const snake: Cell[] = [{ x: nx, y: ny }, ...state.snake];
  let food = state.food;
  let score = state.score;
  let won = false;

  if (eating) {
    score += FOOD_SCORE;
    const grown: GameState = { ...state, snake, food, score };
    food = randomFood(grown);
    won = food.x < 0;
  } else {
    snake.pop();
  }

  return {
    ...state,
    snake,
    dir: nextDir,
    food,
    score,
    over: false,
    won,
    tick: state.tick + 1,
  };
}

/** 便捷方法：判断某方向是否与当前方向相反 */
export function isOpposite(a: Dir, b: Dir): boolean {
  return (
    (a === "up" && b === "down") ||
    (a === "down" && b === "up") ||
    (a === "left" && b === "right") ||
    (a === "right" && b === "left")
  );
}
