/**
 * 贪吃蛇核心引擎（纯逻辑，无 DOM 依赖）
 *
 * 约定：
 * - snake 为坐标数组，snake[0] 是蛇头；
 * - dir 是蛇头当前朝向；
 * - step 返回全新状态对象（不可变风格），撞墙/撞身后 over = true 且蛇身不再移动。
 */

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  width: number;
  height: number;
  /** 蛇身坐标，下标 0 为蛇头 */
  snake: Cell[];
  dir: Dir;
  food: Cell | null;
  score: number;
  over: boolean;
  /** 蛇填满整个棋盘时获胜 */
  won: boolean;
}

export const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const DIRS: Dir[] = ["up", "down", "left", "right"];

export const SCORE_PER_FOOD = 10;

export function opposite(dir: Dir): Dir {
  switch (dir) {
    case "up":
      return "down";
    case "down":
      return "up";
    case "left":
      return "right";
    case "right":
      return "left";
  }
}

const key = (c: Cell) => `${c.x},${c.y}`;

/** 在不与蛇身重叠的格子里随机挑一个作为食物；没有空格时返回 null */
export function randomFood(snake: Cell[], width: number, height: number): Cell | null {
  const occupied = new Set(snake.map(key));
  const free: Cell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

/** 创建一局新游戏：蛇身在棋盘中央水平排列，朝右 */
export function createGame(width = 22, height = 22, initialLength = 4): GameState {
  const w = Math.max(5, Math.floor(width));
  const h = Math.max(5, Math.floor(height));
  const len = Math.max(2, Math.min(Math.floor(initialLength), w - 2));
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);

  const snake: Cell[] = [];
  for (let i = 0; i < len; i++) {
    snake.push({ x: cx - i, y: cy });
  }

  return {
    width: w,
    height: h,
    snake,
    dir: "right",
    food: randomFood(snake, w, h),
    score: 0,
    over: false,
    won: false,
  };
}

/**
 * 推进一步。dir 缺省时沿用当前朝向。
 * 撞墙：立即结束，蛇头不移出棋盘；撞身（含开局直接掉头撞到脖子）：立即结束。
 */
export function step(state: GameState, dir?: Dir): GameState {
  if (state.over) return state;

  const d = dir ?? state.dir;
  const head = state.snake[0];
  const next: Cell = { x: head.x + DELTA[d].x, y: head.y + DELTA[d].y };

  const hitWall =
    next.x < 0 || next.x >= state.width || next.y < 0 || next.y >= state.height;
  if (hitWall) {
    return { ...state, dir: d, over: true };
  }

  const eating = state.food !== null && state.food.x === next.x && state.food.y === next.y;
  // 不吃食物时蛇尾会让位，所以撞“即将离开的尾巴”不算死
  const body = eating ? state.snake : state.snake.slice(0, -1);
  const hitSelf = body.some((c) => c.x === next.x && c.y === next.y);
  if (hitSelf) {
    return { ...state, dir: d, over: true };
  }

  const snake = eating
    ? [next, ...state.snake]
    : [next, ...state.snake.slice(0, -1)];

  if (!eating) {
    return { ...state, snake, dir: d };
  }

  const score = state.score + SCORE_PER_FOOD;
  if (snake.length >= state.width * state.height) {
    return { ...state, snake, dir: d, score, food: null, over: true, won: true };
  }

  return { ...state, snake, dir: d, score, food: randomFood(snake, state.width, state.height) };
}
