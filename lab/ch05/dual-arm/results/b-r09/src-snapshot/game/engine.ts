/**
 * 贪吃蛇核心引擎（纯逻辑，不依赖 DOM）
 *
 * 坐标系：原点在左上角，x 向右、y 向下；up = y-1，down = y+1，left = x-1，right = x+1。
 *
 * 规则：
 * - 蛇头撞墙或撞到任意一节身体即结束（不设「反向输入忽略」豁免），判负当步蛇头原地不动、不出界。
 * - 吃到食物：分数 +10、蛇身增长一节，并在空格中随机生成新食物（不与蛇身重叠、不出界）。
 * - 棋盘被蛇身填满、无处放置食物时，游戏同样结束，food 置为 NO_FOOD。
 */

export type Dir = "up" | "down" | "left" | "right";

export interface Cell {
  x: number;
  y: number;
}

export interface GameState {
  /** 蛇身坐标数组，下标 0 为蛇头 */
  snake: Cell[];
  /** 当前行进方向 */
  dir: Dir;
  /** 食物坐标；棋盘填满时为 { x: -1, y: -1 } */
  food: Cell;
  score: number;
  over: boolean;
  /** 棋盘宽度（格数），step 据此判定撞墙 */
  width: number;
  /** 棋盘高度（格数） */
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** 无空格可放食物时的哨兵坐标 */
const NO_FOOD: Cell = { x: -1, y: -1 };

/** 拒绝采样次数上限；超过则改为枚举全部空格，保证蛇身很长时也一定能放得下 */
const MAX_PROBES = 32;

function isDir(value: unknown): value is Dir {
  return value === "up" || value === "down" || value === "left" || value === "right";
}

function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

function inBounds(cell: Cell, width: number, height: number): boolean {
  return cell.x >= 0 && cell.x < width && cell.y >= 0 && cell.y < height;
}

function randInt(max: number): number {
  return Math.floor(Math.random() * max);
}

/**
 * 在不与蛇身重叠的格子中随机取一格放置食物。
 * 棋盘没有空格时返回 null。
 */
function placeFood(snake: Cell[], width: number, height: number): Cell | null {
  const occupied = new Set(snake.map(cellKey));
  if (occupied.size >= width * height) {
    return null;
  }

  for (let i = 0; i < MAX_PROBES; i += 1) {
    const candidate: Cell = { x: randInt(width), y: randInt(height) };
    if (!occupied.has(cellKey(candidate))) {
      return candidate;
    }
  }

  // 棋盘接近填满时随机采样大概率撞上蛇身，改为精确枚举剩余空格
  const free: Cell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  return free[randInt(free.length)];
}

/**
 * 创建初始局面：2 节蛇身（蛇头与第二节四邻接）、1 个食物、分数 0、未结束。
 * @throws RangeError 棋盘尺寸非法（非正整数，或格子数少于 3：2 节蛇身 + 1 个食物）
 */
export function createGame(width: number, height: number): GameState {
  const valid =
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 1 &&
    height >= 1 &&
    width * height >= 3;
  if (!valid) {
    throw new RangeError("棋盘尺寸必须为正整数，且至少 3 格（2 节蛇身 + 1 个食物）");
  }

  const head: Cell = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  // 第二节放在蛇头左侧；单列棋盘没有左侧时放在下方。初始方向背离第二节。
  const neck: Cell = head.x > 0 ? { x: head.x - 1, y: head.y } : { x: head.x, y: head.y + 1 };
  const dir: Dir = head.x > 0 ? "right" : "up";
  const snake: Cell[] = [head, neck];

  return {
    snake,
    dir,
    // 尺寸校验已保证至少剩 1 个空格，此处不会落到 NO_FOOD
    food: placeFood(snake, width, height) ?? NO_FOOD,
    score: 0,
    over: false,
    width,
    height,
  };
}

/**
 * 朝指定方向推进一步，返回新的状态对象（不修改入参）。
 * 已结束的局面再次推进时原样返回。
 * @throws RangeError 方向取值非法
 */
export function step(state: GameState, dir: Dir): GameState {
  if (state.over) {
    return state;
  }
  if (!isDir(dir)) {
    throw new RangeError(`无效方向：${String(dir)}`);
  }

  const { snake, width, height } = state;
  const head = snake[0];
  const delta = DELTA[dir];
  const nextHead: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  // 撞墙：蛇头原地判负，绝不越界
  if (!inBounds(nextHead, width, height)) {
    return { ...state, over: true };
  }

  // 撞到任意一节身体即结束，不区分该方向是否与当前行进相反
  const body = new Set(snake.slice(1).map(cellKey));
  if (body.has(cellKey(nextHead))) {
    return { ...state, over: true };
  }

  const ate = nextHead.x === state.food.x && nextHead.y === state.food.y;
  if (!ate) {
    // 普通前进：加入新蛇头，去掉尾节
    return { ...state, snake: [nextHead, ...snake.slice(0, -1)], dir };
  }

  // 吃到食物：保留尾节使蛇身增长，并在空格中生成新食物
  const grown: Cell[] = [nextHead, ...snake];
  const food = placeFood(grown, width, height);
  return {
    ...state,
    snake: grown,
    food: food ?? NO_FOOD,
    score: state.score + 10,
    dir,
    over: food === null,
  };
}
