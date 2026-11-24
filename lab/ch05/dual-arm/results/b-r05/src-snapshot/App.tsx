import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createGame, step, type Dir, type GameState } from "./game/engine";

const BOARD_WIDTH = 20;
const BOARD_HEIGHT = 20;
const CELL_SIZE = 22;
const TICK_MS = 110;

const KEY_TO_DIR: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const COLORS = {
  board: "#0f172a",
  head: "#34d399",
  body: "#10b981",
  food: "#f87171",
  accent: "#38bdf8",
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => createGame(BOARD_WIDTH, BOARD_HEIGHT));
  const pendingDir = useRef<Dir>(game.dir);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const dir = KEY_TO_DIR[event.code];
      if (!dir) return;
      event.preventDefault();
      pendingDir.current = dir;
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (game.over) return;
    const timer = window.setInterval(() => {
      setGame((prev) => (prev.over ? prev : step(prev, pendingDir.current)));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [game.over]);

  const restart = useCallback(() => {
    const fresh = createGame(BOARD_WIDTH, BOARD_HEIGHT);
    pendingDir.current = fresh.dir;
    setGame(fresh);
  }, []);

  const occupied = new Set(game.snake.map((cell) => `${cell.x},${cell.y}`));
  const head = game.snake[0];

  const cells: ReactNode[] = [];
  for (let y = 0; y < BOARD_HEIGHT; y += 1) {
    for (let x = 0; x < BOARD_WIDTH; x += 1) {
      const key = `${x},${y}`;
      const isHead = head.x === x && head.y === y;
      const isFood = game.food.x === x && game.food.y === y;
      const isBody = occupied.has(key);
      cells.push(
        <div
          key={key}
          style={{
            width: CELL_SIZE,
            height: CELL_SIZE,
            borderRadius: 4,
            background: isHead
              ? COLORS.head
              : isFood
                ? COLORS.food
                : isBody
                  ? COLORS.body
                  : "transparent",
          }}
        />
      );
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        background: "#020617",
        color: "#e2e8f0",
        fontFamily: "system-ui, 'Segoe UI', sans-serif",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 26, letterSpacing: 2 }}>贪吃蛇</h1>

      <div style={{ display: "flex", gap: 24, fontSize: 15 }}>
        <span>
          分数 <strong style={{ color: COLORS.accent }}>{game.score}</strong>
        </span>
        <span>
          长度 <strong style={{ color: COLORS.accent }}>{game.snake.length}</strong>
        </span>
        <span style={{ color: game.over ? COLORS.food : COLORS.head }}>
          {game.over ? "已结束" : "进行中"}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${BOARD_WIDTH}, ${CELL_SIZE}px)`,
          gridTemplateRows: `repeat(${BOARD_HEIGHT}, ${CELL_SIZE}px)`,
          gap: 2,
          padding: 8,
          borderRadius: 12,
          background: COLORS.board,
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
        }}
      >
        {cells}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <button
          type="button"
          onClick={restart}
          style={{
            padding: "8px 20px",
            borderRadius: 8,
            border: 0,
            background: COLORS.accent,
            color: "#082f49",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          重新开始
        </button>
        <span style={{ opacity: 0.65, fontSize: 13 }}>方向键 / WASD 控制</span>
      </div>
    </main>
  );
}
