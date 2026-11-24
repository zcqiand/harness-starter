/**
 * 贪吃蛇核心引擎（契约见 task-spec.md）
 *
 * 对外导出：
 * - createGame(width, height)：创建初始局面
 * - step(state, dir)：推进一步并返回状态（返回新对象）
 *
 * 状态字段：snake（蛇头在下标 0）/ dir / food / score / over
 */
export type Dir = "up" | "down" | "left" | "right";

export type Cell = { x: number; y: number };

export type GameState = {
  snake: Cell[];
  dir: Dir;
  food: Cell;
  score: number;
  over: boolean;
};

type Board = { width: number; height: number };

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/**
 * 棋盘尺寸不属于契约规定的状态字段，用 WeakMap 随状态对象携带：
 * 既能判定撞墙，又保持对外状态形状与 task-spec 逐字一致。
 */
const boards = new WeakMap<GameState, Board>();

function register(state: GameState, board: Board): GameState {
  boards.set(state, board);
  return state;
}

const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

function randomFood(board: Board, snake: Cell[]): Cell | null {
  const occupied = new Set(snake.map((cell) => `${cell.x},${cell.y}`));
  const candidates: Cell[] = [];
  for (let y = 0; y < board.height; y += 1) {
    for (let x = 0; x < board.width; x += 1) {
      if (!occupied.has(`${x},${y}`)) candidates.push({ x, y });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function createGame(width: number, height: number): GameState {
  const validSize =
    Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0;
  const horizontalOk = validSize && width >= 4;
  const verticalOk = validSize && height >= 4;

  if (!horizontalOk && !verticalOk) {
    throw new RangeError(
      "棋盘至少需要一维长度 ≥4 且另一维 ≥1，才能容纳 2 节蛇身与 1 枚不重叠食物",
    );
  }

  const board: Board = { width, height };

  // 初始蛇身优先水平放置（窄板退化为竖直放置）：蛇头与第二节四邻接，
  // 食物放在行进方向前方的边界格，保证初始局面合法且可直行取食。
  if (horizontalOk) {
    const y = Math.floor(height / 2);
    return register(
      {
        snake: [
          { x: 2, y },
          { x: 1, y },
        ],
        dir: "right",
        food: { x: width - 1, y },
        score: 0,
        over: false,
      },
      board,
    );
  }

  const x = Math.floor(width / 2);
  return register(
    {
      snake: [
        { x, y: 2 },
        { x, y: 1 },
      ],
      dir: "down",
      food: { x, y: height - 1 },
      score: 0,
      over: false,
    },
    board,
  );
}

export function step(state: GameState, dir: Dir): GameState {
  if (state.over) return state;

  const board = boards.get(state);
  if (board === undefined) {
    throw new Error("step 只接受由 createGame 或 step 返回的状态对象");
  }

  const delta = DELTA[dir];
  const head = state.snake[0];
  const nextHead: Cell = { x: head.x + delta.x, y: head.y + delta.y };

  const hitsWall =
    nextHead.x < 0 ||
    nextHead.x >= board.width ||
    nextHead.y < 0 ||
    nextHead.y >= board.height;
  // 按契约从严判定：新蛇头落到当前蛇身任一格（含尾格）即结束，
  // 不设「反向输入忽略」或「尾格同步腾空」豁免。
  const hitsBody = state.snake.some((segment) => sameCell(segment, nextHead));

  if (hitsWall || hitsBody) {
    // 撞墙/撞身当步判负：蛇头留在原地，绝不越界。
    return register(
      {
        snake: state.snake,
        dir,
        food: state.food,
        score: state.score,
        over: true,
      },
      board,
    );
  }

  const ate = sameCell(nextHead, state.food);
  const snake: Cell[] = ate
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  if (ate) {
    const food = randomFood(board, snake);
    // 蛇身填满整盘视为胜利结束；此时棋盘已无合法食物格。
    return register(
      {
        snake,
        dir,
        food: food === null ? state.food : food,
        score: state.score + 10,
        over: food === null,
      },
      board,
    );
  }

  return register(
    {
      snake,
      dir,
      food: state.food,
      score: state.score,
      over: false,
    },
    board,
  );
}
