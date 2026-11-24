export type Point = {
  x: number;
  y: number;
};

export type Direction = "up" | "down" | "left" | "right";

export type GameState = {
  snake: Point[];
  dir: Direction;
  food: Point;
  score: number;
  over: boolean;
  width: number;
  height: number;
};

const DELTAS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const DIRECTIONS: Direction[] = ["up", "down", "left", "right"];

function isDirection(value: unknown): value is Direction {
  return typeof value === "string" && DIRECTIONS.includes(value as Direction);
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function keyOf(point: Point): string {
  return `${point.x},${point.y}`;
}

function randomFood(snake: Point[], width: number, height: number): Point | null {
  const occupied = new Set(snake.map(keyOf));
  const freeCells: Point[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(keyOf({ x, y }))) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) {
    return null;
  }

  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

export function createGame(width: number, height: number): GameState {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 2 ||
    height < 1 ||
    width * height < 3
  ) {
    throw new RangeError("the board must contain at least one free cell");
  }

  const headX = Math.floor(width / 2);
  const headY = Math.floor(height / 2);
  const snake: Point[] = [
    { x: headX, y: headY },
    { x: headX - 1, y: headY },
  ];
  const food = randomFood(snake, width, height);

  if (food === null) {
    throw new Error("unable to place the initial food");
  }

  return {
    snake,
    dir: "right",
    food,
    score: 0,
    over: false,
    width,
    height,
  };
}

export function step(state: GameState, dir: Direction): GameState {
  if (!isDirection(dir)) {
    throw new TypeError("dir must be up, down, left, or right");
  }

  const next: GameState = {
    ...state,
    snake: state.snake.map((segment) => ({ ...segment })),
    food: { ...state.food },
  };

  if (next.over) {
    return next;
  }

  const delta = DELTAS[dir];
  const head = next.snake[0];
  const newHead: Point = {
    x: head.x + delta.x,
    y: head.y + delta.y,
  };
  const outsideBoard =
    newHead.x < 0 ||
    newHead.x >= next.width ||
    newHead.y < 0 ||
    newHead.y >= next.height;
  const hitsSnake = next.snake.some((segment) => samePoint(segment, newHead));

  if (outsideBoard || hitsSnake) {
    return {
      ...next,
      dir,
      over: true,
    };
  }

  const eatsFood = samePoint(newHead, next.food);
  const movedSnake = [newHead, ...next.snake];

  if (eatsFood) {
    const food = randomFood(movedSnake, next.width, next.height);
    return {
      ...next,
      snake: movedSnake,
      dir,
      score: next.score + 10,
      food: food ?? next.food,
      over: food === null,
    };
  }

  return {
    ...next,
    snake: [...movedSnake.slice(0, -1)],
    dir,
  };
}
