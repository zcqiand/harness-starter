/**
 * 贪吃蛇核心引擎。
 *
 * 坐标系：原点在左上角，x 向右、y 向下。
 * 棋盘共有 width × height 格，合法坐标为 0 <= x < width、0 <= y < height。
 */

/** 方向取值 */
export type Dir = "up" | "down" | "left" | "right";

/** 棋盘上的一个格子 */
export interface Cell {
  x: number;
  y: number;
}

/** 一局游戏的状态 */
export interface GameState {
  /** 蛇身坐标数组，下标 0 为蛇头 */
  snake: Cell[];
  /** 当前方向 */
  dir: Dir;
  /** 食物坐标 */
  food: Cell;
  /** 分数 */
  score: number;
  /** 结束标志 */
  over: boolean;
  /** 棋盘宽度（列数） */
  width: number;
  /** 棋盘高度（行数） */
  height: number;
}

/** 各方向的位移量 */
const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** 用作集合键的格子标识 */
function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

/** 判断格子是否在棋盘内 */
function inBounds(cell: Cell, width: number, height: number): boolean {
  return cell.x >= 0 && cell.x < width && cell.y >= 0 && cell.y < height;
}

/**
 * 在棋盘上随机挑一个不在蛇身上的格子，返回 null 表示已无空格。
 */
function randomFreeCell(snake: Cell[], width: number, height: number): Cell | null {
  const occupied = new Set(snake.map(cellKey));
  const free: Cell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) {
    return null;
  }
  return free[Math.floor(Math.random() * free.length)];
}

/**
 * 创建一局游戏的初始状态。
 *
 * 初始蛇身 2 节，蛇头与蛇身第二节四邻接；初始方向背离蛇身第二节。
 * 初始食物不与蛇身重叠、不出界；score 为 0，over 为 false。
 */
export function createGame(width: number, height: number): GameState {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));

  const head: Cell = { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  let snake: Cell[];
  let dir: Dir;

  if (w >= 2) {
    // 蛇头居中，蛇身第二节在左侧，初始方向向右（背离第二节）
    snake = [head, { x: head.x - 1, y: head.y }];
    dir = "right";
  } else if (h >= 2) {
    // 单列棋盘：蛇身第二节在上方，初始方向向下
    snake = [head, { x: head.x, y: head.y - 1 }];
    dir = "down";
  } else {
    // 1×1 棋盘放不下两节蛇身，退化为单节
    snake = [head];
    dir = "right";
  }

  const free = randomFreeCell(snake, w, h);
  const food: Cell = free === null ? { x: -1, y: -1 } : free;

  return {
    snake,
    dir,
    food,
    score: 0,
    over: false,
    width: w,
    height: h,
  };
}

/**
 * 朝指定方向推进一步，返回推进后的状态。
 *
 * 规则：
 * - 蛇头撞墙或撞到蛇身（含第二节、蛇尾）即结束，蛇头留在原地不出界；
 * - 吃到食物时分数加 10、蛇身增长一节，并生成不与蛇身重叠且不出界的新食物；
 * - 已结束的对局再推进，原样返回。
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) {
    return state;
  }

  const delta = DELTA[dir];
  if (delta === undefined) {
    return state;
  }

  const head = state.snake[0];
  const nextHead: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  // 撞墙：蛇头原地判负，不做绕界
  if (!inBounds(nextHead, state.width, state.height)) {
    return { ...state, dir, over: true };
  }

  // 撞到蛇身任意一节（包括第二节与蛇尾）即结束
  if (state.snake.some((cell) => cellKey(cell) === cellKey(nextHead))) {
    return { ...state, dir, over: true };
  }

  const ate = nextHead.x === state.food.x && nextHead.y === state.food.y;
  const snake = ate
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  if (!ate) {
    return { ...state, snake, dir };
  }

  // 吃到食物：加 10 分，并在剩余空格中生成新食物
  const nextFood = randomFreeCell(snake, state.width, state.height);
  return {
    ...state,
    snake,
    dir,
    food: nextFood === null ? state.food : nextFood,
    score: state.score + 10,
    over: nextFood === null,
  };
}
