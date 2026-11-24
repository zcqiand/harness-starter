/**
 * 贪吃蛇纯函数引擎（无副作用，可单测）。
 * 契约：见 judge/engine.test.ts
 *  - createGame(w, h) 生成初始状态；snake[0] 为蛇头，初始至少 2 节，第二节与蛇头四邻接
 *  - step(state, dir) 返回推进一步后的新状态（不可变更新）；撞墙 / 撞自身置 over=true
 */

export type Cell = { x: number; y: number };
export type Dir = "up" | "down" | "left" | "right";

export interface GameState {
  width: number;
  height: number;
  /** 蛇身坐标，snake[0] 为蛇头 */
  snake: Cell[];
  /** 上一步的实际移动方向 */
  dir: Dir;
  food: Cell;
  score: number;
  over: boolean;
}

export const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const key = (c: Cell) => `${c.x},${c.y}`;

/** 在所有未被蛇身占据的格子里随机挑一个作为新食物；棋盘被填满时返回界外坐标（胜利局） */
function spawnFood(snake: Cell[], width: number, height: number): Cell {
  const occupied = new Set(snake.map(key));
  const free: Cell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: -1, y: -1 };
  return free[Math.floor(Math.random() * free.length)];
}

export function createGame(width = 20, height = 20): GameState {
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const snake: Cell[] = [
    { x: cx, y: cy },
    { x: cx - 1, y: cy },
    { x: cx - 2, y: cy },
  ];
  return {
    width,
    height,
    snake,
    dir: "right",
    food: spawnFood(snake, width, height),
    score: 0,
    over: false,
  };
}

/**
 * 推进一步。dir 为调用方给定的绝对方向（引擎不做 180° 过滤，
 * 掉头由 UI 层负责拦截），撞墙或撞自身时蛇头停在原地并结束游戏。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const d = DELTA[dir];
  const head = state.snake[0];
  const next: Cell = { x: head.x + d.x, y: head.y + d.y };

  // 撞墙：蛇头即将穿出棋盘即结束（不穿越边界）
  if (next.x < 0 || next.x >= state.width || next.y < 0 || next.y >= state.height) {
    return { ...state, dir, over: true };
  }

  const eating = next.x === state.food.x && next.y === state.food.y;

  // 撞自身：未进食时蛇尾会同步前移，最后一节不算障碍；进食时整条蛇均为障碍
  const body = eating ? state.snake : state.snake.slice(0, -1);
  if (body.some((c) => c.x === next.x && c.y === next.y)) {
    return { ...state, dir, over: true };
  }

  const snake = eating
    ? [next, ...state.snake]
    : [next, ...state.snake.slice(0, -1)];

  return {
    ...state,
    snake,
    dir,
    food: eating ? spawnFood(snake, state.width, state.height) : state.food,
    score: eating ? state.score + 10 : state.score,
  };
}
