import { useEffect, useRef, useState } from "react";
import { createGame, step, type Dir, type GameState } from "./game/engine";

const SIZE = 20;
const CELL = 22;
const TICK_MS = 120;

const KEY_DIR: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => createGame(SIZE, SIZE));
  // 按键只暂存方向，到下一个节拍才应用，避免一个节拍内连按两次导致瞬移
  const pendingDir = useRef<Dir>(game.dir);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.key];
      if (!dir) return;
      e.preventDefault();
      // 引擎没有「反向豁免」（撞身体即结束），所以反向按键在界面层直接忽略
      if (OPPOSITE[dir] !== pendingDir.current) {
        pendingDir.current = dir;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (game.over) return;
    const timer = window.setInterval(() => {
      setGame((g) => (g.over ? g : step(g, pendingDir.current)));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [game.over]);

  const restart = () => {
    const next = createGame(SIZE, SIZE);
    pendingDir.current = next.dir;
    setGame(next);
  };

  const bodyIndex = new Map(
    game.snake.map((cell, i): [string, number] => [`${cell.x},${cell.y}`, i]),
  );

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        padding: 24,
      }}
    >
      <h1 style={{ margin: 0, fontSize: 20 }}>贪吃蛇</h1>
      <p style={{ margin: 0, fontSize: 14, color: "#475569" }}>
        分数 {game.score} · 蛇长 {game.snake.length} · 方向键控制
        {game.over ? " · 已结束" : ""}
      </p>
      <div
        role="img"
        aria-label={`贪吃蛇棋盘，${SIZE}×${SIZE}，分数 ${game.score}`}
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${SIZE}, ${CELL}px)`,
          gap: 1,
          padding: 4,
          background: "#cbd5e1",
          borderRadius: 6,
        }}
      >
        {Array.from({ length: SIZE * SIZE }, (_, i) => {
          const x = i % SIZE;
          const y = Math.floor(i / SIZE);
          const index = bodyIndex.get(`${x},${y}`);
          const isFood = game.food.x === x && game.food.y === y;
          const background = isFood
            ? "#ef4444"
            : index === 0
              ? "#065f46"
              : index !== undefined
                ? "#10b981"
                : "#f8fafc";
          return <div key={i} style={{ width: CELL, height: CELL, borderRadius: 3, background }} />;
        })}
      </div>
      {game.over && (
        <button
          type="button"
          onClick={restart}
          style={{ fontSize: 14, padding: "6px 14px", cursor: "pointer" }}
        >
          重新开始
        </button>
      )}
    </main>
  );
}
