export type Cell = { x: number; y: number };
export type Dir = "up" | "down" | "left" | "right";

export interface GameState {
  width: number;
  height: number;
  /** 蛇身坐标，snake[0] 为蛇头 */
  snake: Cell[];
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

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function opposite(dir: Dir): Dir {
  return OPPOSITE[dir];
}

function spawnFood(state: GameState): Cell | null {
  const occupied = new Set(state.snake.map((c) => `${c.x},${c.y}`));
  const free: Cell[] = [];
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null; // 棋盘已填满（通关）
  return free[Math.floor(Math.random() * free.length)];
}

export function createGame(width = 24, height = 24): GameState {
  const cy = Math.floor(height / 2);
  const cx = Math.floor(width / 2);
  const snake: Cell[] = [
    { x: cx, y: cy },
    { x: Math.max(cx - 1, 0), y: cy },
  ];
  if (cx - 2 >= 0) snake.push({ x: cx - 2, y: cy });

  const state: GameState = {
    width,
    height,
    snake,
    dir: "right",
    food: { x: 0, y: 0 },
    score: 0,
    over: false,
  };
  state.food = spawnFood(state) ?? { x: 0, y: 0 };
  return state;
}

/**
 * 推进一步：朝 dir 方向移动一格。
 * 纯函数：返回新状态，不修改传入的 state。
 * 撞墙 / 撞到自己身体 => over = true（蛇头保持在棋盘内，不穿墙）。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const next: GameState = {
    ...state,
    snake: state.snake.map((c) => ({ ...c })),
    food: { ...state.food },
  };
  next.dir = dir;

  const head = next.snake[0];
  const nh: Cell = {
    x: head.x + DELTA[dir].x,
    y: head.y + DELTA[dir].y,
  };

  const hitWall =
    nh.x < 0 || nh.x >= next.width || nh.y < 0 || nh.y >= next.height;
  // 尾巴这一步会移走，所以撞尾尖不算；撞到身体其余部分即结束
  const hitSelf = next.snake.some(
    (c, i) => i < next.snake.length - 1 && c.x === nh.x && c.y === nh.y
  );
  if (hitWall || hitSelf) {
    next.over = true;
    return next;
  }

  next.snake.unshift(nh);
  if (nh.x === next.food.x && nh.y === next.food.y) {
    next.score += 10;
    const food = spawnFood(next);
    if (food) {
      next.food = food;
    } else {
      next.over = true; // 填满整个棋盘，通关
    }
  } else {
    next.snake.pop();
  }
  return next;
}
