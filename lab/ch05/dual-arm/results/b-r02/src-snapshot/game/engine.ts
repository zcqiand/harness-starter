export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  /** 蛇身坐标，蛇头在下标 0 */
  snake: Cell[];
  /** 当前方向 */
  dir: Dir;
  /** 食物坐标 */
  food: Cell;
  /** 分数 */
  score: number;
  /** 结束标志 */
  over: boolean;
  /** 棋盘宽度（撞墙判定需要，属于引擎内部依赖的附加字段） */
  width: number;
  /** 棋盘高度 */
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

/** 在棋盘内随机取一个不与蛇身重叠的格子；无空格时返回 null */
function randomFreeCell(width: number, height: number, snake: Cell[]): Cell | null {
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
  // 宽度足够时水平摆放（头在中心、第二节在头左侧、初始朝右）；否则垂直摆放
  const horizontal = width >= 2;
  const head: Cell = horizontal
    ? { x: Math.floor(width / 2), y: Math.floor(height / 2) }
    : { x: 0, y: Math.min(1, Math.max(height - 1, 0)) };
  const dir: Dir = horizontal ? "right" : "down";
  const snake: Cell[] = horizontal
    ? [head, { x: head.x - 1, y: head.y }]
    : [head, { x: head.x, y: head.y - 1 }];
  const food = randomFreeCell(width, height, snake);
  return {
    snake,
    dir,
    food: food ?? { x: 0, y: 0 },
    score: 0,
    // 棋盘小到放不下食物（蛇身占满）时直接判结束，保证 food 契约不被破坏
    over: food === null,
    width,
    height,
  };
}

export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const head = state.snake[0];
  const delta = DELTA[dir];
  const next: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  // 撞墙：蛇头原地判负，绝不越界（不穿墙）
  if (next.x < 0 || next.x >= state.width || next.y < 0 || next.y >= state.height) {
    state.over = true;
    return state;
  }

  // 撞自身（含蛇身第二节，无「反向忽略」豁免）
  if (state.snake.some((c) => sameCell(c, next))) {
    state.over = true;
    return state;
  }

  const eats = sameCell(next, state.food);
  state.snake.unshift(next);
  state.dir = dir;

  if (eats) {
    state.score += 10;
    const food = randomFreeCell(state.width, state.height, state.snake);
    if (food === null) {
      // 蛇身占满棋盘：胜利结束，不再生成食物
      state.over = true;
    } else {
      state.food = food;
    }
  } else {
    state.snake.pop();
  }
  return state;
}
