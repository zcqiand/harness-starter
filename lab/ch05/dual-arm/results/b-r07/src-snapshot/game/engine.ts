/**
 * 贪吃蛇核心引擎。
 *
 * 坐标系：原点在棋盘左上角，x 向右、y 向下。
 * 方向约定："up" = y-1，"down" = y+1，"left" = x-1，"right" = x+1。
 *
 * 规则要点：
 * - 蛇头撞墙或撞到蛇身（含蛇身第二节，即尾巴）当步立即结束，蛇头原地判负、绝不出界；
 * - 吃到食物 +10 分、蛇身增长一节，同时生成不出界且不与蛇身重叠的新食物；
 * - 不设「反向输入忽略」豁免：朝蛇身推进同样判结束。
 */

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  /** 棋盘列数 */
  width: number;
  /** 棋盘行数 */
  height: number;
  /** 蛇身坐标，下标 0 为蛇头 */
  snake: Cell[];
  /** 当前行进方向 */
  dir: Dir;
  /** 食物坐标 */
  food: Cell;
  /** 得分，每吃一个食物 +10 */
  score: number;
  /** 结束标志 */
  over: boolean;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** 尺寸归一：非法/非有限值退化为 1，小数向下取整。 */
function normalizeSize(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

function isInBounds(cell: Cell, width: number, height: number): boolean {
  return cell.x >= 0 && cell.x < width && cell.y >= 0 && cell.y < height;
}

/**
 * 撞身体判定：从下标 1 起算，尾巴格同样算身体。
 * 初始蛇身仅两节，第二节即尾巴，故此处不做「尾巴会让开」的豁免。
 */
function hitsBody(snake: Cell[], target: Cell): boolean {
  for (let i = 1; i < snake.length; i += 1) {
    if (snake[i].x === target.x && snake[i].y === target.y) {
      return true;
    }
  }
  return false;
}

/** 由尾巴格指向头部格的方向，用作初始行进方向。 */
function directionFrom(tail: Cell, head: Cell): Dir {
  if (head.x > tail.x) return "right";
  if (head.x < tail.x) return "left";
  if (head.y > tail.y) return "down";
  return "up";
}

/**
 * 初始蛇身：两节，蛇头居中，第二节与蛇头上下（或左右）相邻。
 * 退化的小棋盘放不下两节时，退化为重叠的两节，保证字段形状稳定。
 */
function createInitialSnake(width: number, height: number): Cell[] {
  const head: Cell = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  if (height > 1) {
    const neckY = head.y + 1 < height ? head.y + 1 : head.y - 1;
    return [head, { x: head.x, y: neckY }];
  }
  if (width > 1) {
    const neckX = head.x + 1 < width ? head.x + 1 : head.x - 1;
    return [head, { x: neckX, y: head.y }];
  }
  return [head, { x: head.x, y: head.y }];
}

/** 在不与 occupied 重叠且不出界的空格中随机取一格；无空格时返回 null。 */
function pickFreeCell(width: number, height: number, occupied: Set<string>): Cell | null {
  const free: Cell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(cellKey(x, y))) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

/**
 * 创建初始状态：两节蛇身、蛇头居中，食物落在不与蛇身重叠的界内空格。
 */
export function createGame(width: number, height: number): GameState {
  const w = normalizeSize(width);
  const h = normalizeSize(height);
  const snake = createInitialSnake(w, h);
  const occupied = new Set(snake.map((cell) => cellKey(cell.x, cell.y)));
  const food = pickFreeCell(w, h, occupied);

  return {
    width: w,
    height: h,
    snake,
    dir: directionFrom(snake[snake.length - 1], snake[0]),
    // 仅当棋盘被蛇身填满（退化小棋盘）时无空格，此时退化为蛇头格
    food: food ?? { x: snake[0].x, y: snake[0].y },
    score: 0,
    over: false,
  };
}

/**
 * 推进一步。返回新状态（不修改入参）；已结束的状态再次推进保持结束。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) {
    return { ...state, over: true };
  }

  const head = state.snake[0];
  if (!head) {
    return { ...state, over: true };
  }

  const width = normalizeSize(state.width);
  const height = normalizeSize(state.height);
  const delta = DELTA[dir] ?? DELTA[state.dir];
  const target: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  // 撞墙或撞身体：蛇头原地判负，坐标不出界
  if (!isInBounds(target, width, height) || hitsBody(state.snake, target)) {
    return { ...state, over: true };
  }

  const ate = target.x === state.food.x && target.y === state.food.y;
  const snake: Cell[] = ate
    ? [target, ...state.snake]
    : [target, ...state.snake.slice(0, -1)];

  let food = state.food;
  let over = false;
  if (ate) {
    const occupied = new Set(snake.map((cell) => cellKey(cell.x, cell.y)));
    const nextFood = pickFreeCell(width, height, occupied);
    if (nextFood) {
      food = nextFood;
    } else {
      // 蛇身填满棋盘：通关。已无空格可放食物，保留原坐标（游戏同时结束）
      over = true;
    }
  }

  return {
    width,
    height,
    snake,
    dir,
    food,
    score: ate ? state.score + 10 : state.score,
    over,
  };
}
