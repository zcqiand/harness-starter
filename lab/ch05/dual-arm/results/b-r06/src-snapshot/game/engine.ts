/**
 * src/game/engine.ts — 贪吃蛇核心引擎
 *
 * 契约见 task-spec.md：
 * - createGame(width, height) 创建初始状态
 * - step(state, dir) 推进一步，原地修改并返回原对象（judge 优先读返回值）
 * - 撞墙 / 撞自身立即判负：蛇头原地不动、不出界、不绕界
 * - 吃到食物 +10 分，并生成不与蛇身重叠、不出界的新食物
 */

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  /** 蛇身坐标数组，蛇头在下标 0 */
  snake: Cell[];
  /** 当前方向 */
  dir: Dir;
  /** 食物坐标 */
  food: Cell;
  /** 分数 */
  score: number;
  /** 结束标志 */
  over: boolean;
  /** 棋盘宽度（引擎内部用于边界判定） */
  width: number;
  /** 棋盘高度（引擎内部用于边界判定） */
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** 在所有不与蛇身重叠的合法格子里随机挑选新食物；棋盘已满时返回 null */
function randomFood(snake: Cell[], width: number, height: number): Cell | null {
  const occupied = new Set(snake.map((c) => `${c.x},${c.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

export function createGame(width: number, height: number): GameState {
  const midY = Math.floor(height / 2);
  const snake: Cell[] =
    width >= 2
      ? [
          { x: Math.min(2, width - 1), y: midY },
          { x: Math.min(2, width - 1) - 1, y: midY },
        ]
      : [
          { x: 0, y: Math.min(2, height - 1) },
          { x: 0, y: Math.min(2, height - 1) - 1 },
        ];
  return {
    snake,
    dir: "right",
    food: randomFood(snake, width, height) ?? { x: 0, y: 0 },
    score: 0,
    over: false,
    width,
    height,
  };
}

export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const head = state.snake[0];
  const next: Cell = {
    x: head.x + DELTA[dir].x,
    y: head.y + DELTA[dir].y,
  };

  // 撞墙：原地判负，保证任何一步蛇头都不越界（禁止绕界穿行）
  if (next.x < 0 || next.x >= state.width || next.y < 0 || next.y >= state.height) {
    state.over = true;
    return state;
  }

  // 撞自身：不设「反向输入忽略」豁免，撞到任何一节（含第二节）即结束
  if (state.snake.some((seg) => seg.x === next.x && seg.y === next.y)) {
    state.over = true;
    return state;
  }

  state.dir = dir;
  state.snake.unshift(next);

  if (next.x === state.food.x && next.y === state.food.y) {
    // 吃到食物：+10 分、蛇身增长，并生成新食物
    state.score += 10;
    const food = randomFood(state.snake, state.width, state.height);
    if (food === null) {
      // 蛇身填满整个棋盘：无空位生成食物，视为胜利结束
      state.over = true;
    } else {
      state.food = food;
    }
  } else {
    // 未吃到食物：蛇尾同步前移，蛇身长度不变
    state.snake.pop();
  }

  return state;
}
