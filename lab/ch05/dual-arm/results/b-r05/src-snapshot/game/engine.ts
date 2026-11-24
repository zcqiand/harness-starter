/**
 * 贪吃蛇核心引擎（纯函数，无 DOM 依赖）。
 *
 * 坐标系：原点在棋盘左上角，x 向右、y 向下。
 * 规则：
 * - 撞墙或撞到自身即刻结束，蛇头停在原地（不穿墙、不绕界）。
 * - 吃到食物 +10 分并生长一节，同时在蛇身之外重新生成食物。
 * - 不设「反向输入豁免」：朝蛇身推进同样判结束。
 */

/** 方向取值 */
export type Dir = "up" | "down" | "left" | "right";

/** 棋盘上的一个格子 */
export interface Cell {
  x: number;
  y: number;
}

/** 一局游戏的状态快照 */
export interface GameState {
  /** 蛇身坐标，索引 0 为蛇头 */
  snake: Cell[];
  /** 当前朝向 */
  dir: Dir;
  /** 食物坐标；棋盘被填满时为棋盘外的 {-1, -1} */
  food: Cell;
  /** 已得分数 */
  score: number;
  /** 是否结束 */
  over: boolean;
  /** 棋盘列数 */
  width: number;
  /** 棋盘行数 */
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function isDir(value: unknown): value is Dir {
  return value === "up" || value === "down" || value === "left" || value === "right";
}

function assertBoard(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError(`棋盘尺寸必须为正整数，收到 ${width}x${height}`);
  }
  if (width * height < 2) {
    throw new RangeError(`棋盘至少需要 2 个格子才能容纳初始蛇身，收到 ${width}x${height}`);
  }
}

/** 初始蛇身：2 节，蛇头与第二节四邻接，尽量放在棋盘中部 */
function initialSnake(width: number, height: number): Cell[] {
  const head = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  if (head.x > 0) return [head, { x: head.x - 1, y: head.y }];
  if (head.x < width - 1) return [head, { x: head.x + 1, y: head.y }];
  if (head.y > 0) return [head, { x: head.x, y: head.y - 1 }];
  return [head, { x: head.x, y: head.y + 1 }];
}

/** 由「第二节 → 蛇头」的位移推出初始朝向 */
function facing(from: Cell, to: Cell): Dir {
  if (to.x > from.x) return "right";
  if (to.x < from.x) return "left";
  if (to.y > from.y) return "down";
  return "up";
}

function keyOf(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

/** 在蛇身之外的空格中随机挑一格；没有空格时返回 null */
function randomFreeCell(snake: Cell[], width: number, height: number): Cell | null {
  const occupied = new Set(snake.map(keyOf));
  const free: Cell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

function outOfBounds(cell: Cell, width: number, height: number): boolean {
  return cell.x < 0 || cell.x > width - 1 || cell.y < 0 || cell.y > height - 1;
}

/** 撞到自身任意一节即算碰撞（含紧邻蛇头的第二节） */
function hitsBody(cell: Cell, snake: Cell[]): boolean {
  return snake.some((segment) => segment.x === cell.x && segment.y === cell.y);
}

/**
 * 创建一局新游戏。
 * @param width 棋盘列数
 * @param height 棋盘行数
 */
export function createGame(width: number, height: number): GameState {
  assertBoard(width, height);
  const snake = initialSnake(width, height);
  const food = randomFreeCell(snake, width, height);
  return {
    snake,
    dir: facing(snake[1], snake[0]),
    food: food ?? { x: -1, y: -1 },
    score: 0,
    over: food === null,
    width,
    height,
  };
}

/**
 * 推进一步：朝指定方向移动一格。
 *
 * 撞墙或撞到自身时返回 `over: true` 的状态，蛇头保持原位（不穿墙）。
 * 已结束的状态再次推进时原样返回，不会继续移动。
 *
 * @param state 当前状态（不会被修改）
 * @param dir 本步方向
 * @returns 推进后的新状态
 */
export function step(state: GameState, dir: Dir): GameState {
  if (!isDir(dir)) {
    throw new TypeError(`非法方向：${String(dir)}，应为 up/down/left/right`);
  }
  if (state.over) return state;

  const head = state.snake[0];
  const delta = DELTA[dir];
  const next = { x: head.x + delta.x, y: head.y + delta.y };

  if (outOfBounds(next, state.width, state.height) || hitsBody(next, state.snake)) {
    return { ...state, dir, over: true };
  }

  const ate = next.x === state.food.x && next.y === state.food.y;
  // 吃到食物时保留尾节（生长），否则甩掉尾节（等长平移）
  const snake = ate ? [next, ...state.snake] : [next, ...state.snake.slice(0, -1)];

  if (!ate) {
    return { ...state, snake, dir };
  }

  const food = randomFreeCell(snake, state.width, state.height);
  return {
    ...state,
    snake,
    dir,
    food: food ?? { x: -1, y: -1 },
    score: state.score + 10,
    over: food === null,
  };
}
