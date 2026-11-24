import { useCallback, useEffect, useState } from "react";
import { createGame, step, type Dir, type GameState } from "./game/engine";

const BOARD_WIDTH = 20;
const BOARD_HEIGHT = 16;
const CELL_SIZE = 24;
const TICK_MS = 160;

const KEY_TO_DIR: Record<string, Dir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export default function App() {
  const [game, setGame] = useState<GameState>(() => createGame(BOARD_WIDTH, BOARD_HEIGHT));

  const turn = useCallback((dir: Dir) => {
    setGame((prev) => (prev.over ? prev : step(prev, dir)));
  }, []);

  const restart = useCallback(() => {
    setGame(createGame(BOARD_WIDTH, BOARD_HEIGHT));
  }, []);

  // 方向键转向
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const dir = KEY_TO_DIR[event.key];
      if (dir === undefined) return;
      event.preventDefault();
      turn(dir);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [turn]);

  // 按当前方向自动推进
  useEffect(() => {
    if (game.over) return;
    const timer = window.setInterval(() => turn(game.dir), TICK_MS);
    return () => window.clearInterval(timer);
  }, [game.dir, game.over, turn]);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 24, color: "#1f2937" }}>
      <h1 style={{ fontSize: 20, margin: "0 0 12px" }}>贪吃蛇</h1>

      <p style={{ margin: "0 0 12px", fontSize: 14 }}>
        得分：<strong data-testid="score">{game.score}</strong>
        <span style={{ marginLeft: 16 }}>
          {game.over ? "已结束（按「重新开始」再来一局）" : "方向键转向"}
        </span>
      </p>

      <div
        data-testid="board"
        style={{
          position: "relative",
          width: BOARD_WIDTH * CELL_SIZE,
          height: BOARD_HEIGHT * CELL_SIZE,
          background: "#f8fafc",
          border: "2px solid #cbd5e1",
          borderRadius: 6,
          boxSizing: "content-box",
        }}
      >
        {/* 棋盘格线 */}
        {Array.from({ length: BOARD_WIDTH * BOARD_HEIGHT }, (_, index) => {
          const x = index % BOARD_WIDTH;
          const y = Math.floor(index / BOARD_WIDTH);
          return (
            <div
              key={`grid-${index}`}
              style={{
                position: "absolute",
                left: x * CELL_SIZE,
                top: y * CELL_SIZE,
                width: CELL_SIZE,
                height: CELL_SIZE,
                boxSizing: "border-box",
                border: "1px solid #eef2f7",
              }}
            />
          );
        })}

        {/* 食物 */}
        <div
          style={{
            position: "absolute",
            left: game.food.x * CELL_SIZE + 5,
            top: game.food.y * CELL_SIZE + 5,
            width: CELL_SIZE - 10,
            height: CELL_SIZE - 10,
            borderRadius: "50%",
            background: "#ef4444",
          }}
        />

        {/* 蛇身，下标 0 为蛇头 */}
        {game.snake.map((cell, index) => (
          <div
            key={`${cell.x}-${cell.y}-${index}`}
            style={{
              position: "absolute",
              left: cell.x * CELL_SIZE + 2,
              top: cell.y * CELL_SIZE + 2,
              width: CELL_SIZE - 4,
              height: CELL_SIZE - 4,
              borderRadius: 4,
              background: index === 0 ? "#16a34a" : "#4ade80",
            }}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={restart}
        style={{
          marginTop: 16,
          padding: "8px 16px",
          fontSize: 14,
          border: "1px solid #cbd5e1",
              borderRadius: 6,
              background: "#ffffff",
              cursor: "pointer",
        }}
      >
        重新开始
      </button>
    </main>
  );
}
