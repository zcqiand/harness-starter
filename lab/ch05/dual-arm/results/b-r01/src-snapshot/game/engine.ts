export type Cell = { x: number; y: number };
export type Dir = "up" | "down" | "left" | "right";

export interface GameState {
  snake: Cell[];
  dir: Dir;
  food: Cell;
  score: number;
  over: boolean;
  width: number;
  height: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

const inBounds = (c: Cell, w: number, h: number): boolean =>
  c.x >= 0 && c.x < w && c.y >= 0 && c.y < h;

/** 在不与蛇身重叠且不出界的空格中随机生成食物；无空格时维持原位（棋盘已满）。 */
const spawnFood = (state: GameState): Cell => {
  const free: Cell[] = [];
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      const cell = { x, y };
      if (!state.snake.some((s) => sameCell(s, cell))) free.push(cell);
    }
  }
  if (free.length === 0) return state.food;
  return free[Math.floor(Math.random() * free.length)];
};

export function createGame(width: number, height: number): GameState {
  const head = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  // 初始两节水平相邻：头在中间，第二节在其左侧；若左侧越界则放右侧。
  const neck = { x: head.x > 0 ? head.x - 1 : head.x + 1, y: head.y };
  const snake = [head, neck];
  const state: GameState = {
    snake,
    dir: head.x > 0 ? "right" : "left",
    food: { x: 0, y: 0 },
    score: 0,
    over: false,
    width,
    height,
  };
  state.food = spawnFood(state);
  return state;
}

export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const delta = DELTA[dir];
  const head = state.snake[0];
  const next: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  // 撞墙：当步判负，蛇头停留在界内（禁止任何形式的绕界穿墙）。
  if (!inBounds(next, state.width, state.height)) {
    return { ...state, dir, over: true };
  }

  // 撞自身（含紧邻的第二节）：当步判负，不做「反向输入忽略」豁免。
  if (state.snake.some((seg) => sameCell(seg, next))) {
    return { ...state, dir, over: true };
  }

  const eating = sameCell(next, state.food);
  const snake = eating
    ? [next, ...state.snake] // 吃到食物：蛇身增长，尾节保留
    : [next, ...state.snake.slice(0, -1)]; // 未吃到：头进尾退

  const nextState: GameState = {
    ...state,
    snake,
    dir,
    food: state.food,
    score: state.score + (eating ? 10 : 0),
    over: false,
  };
  if (eating) nextState.food = spawnFood(nextState);
  return nextState;
}
