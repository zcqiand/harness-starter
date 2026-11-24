import { useEffect, useRef, type TouchEvent } from "react";
import { DELTA, type Dir, type GameState } from "./game/engine";
import { useSnakeGame } from "./game/useSnakeGame";

const COLS = 20;
const ROWS = 20;
const CELL = 24;
const SIZE = CELL * COLS;

const ARROW: Record<Dir, string> = { up: "▲", down: "▼", left: "◀", right: "▶" };

function drawBoard(canvas: HTMLCanvasElement, game: GameState) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const px = SIZE * dpr;
  if (canvas.width !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 棋盘底色 + 微弱棋盘格
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "rgba(148, 163, 184, 0.045)";
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }

  // 食物：红苹果 + 叶片 + 高光
  if (game.food.x >= 0) {
    const fx = game.food.x * CELL + CELL / 2;
    const fy = game.food.y * CELL + CELL / 2;
    ctx.save();
    ctx.shadowColor = "rgba(239, 68, 68, 0.8)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(fx, fy + 1, CELL * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.beginPath();
    ctx.arc(fx - CELL * 0.1, fy - CELL * 0.08, CELL * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(fx + CELL * 0.12, fy - CELL * 0.3, CELL * 0.14, CELL * 0.07, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 蛇身：沿中心连线描出圆角管线，颜色由头部到尾部渐深
  const centers = game.snake.map((c) => ({
    x: c.x * CELL + CELL / 2,
    y: c.y * CELL + CELL / 2,
  }));
  const head = centers[0];
  const tail = centers[centers.length - 1];
  const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
  grad.addColorStop(0, "#86efac");
  grad.addColorStop(0.35, "#4ade80");
  grad.addColorStop(1, "#15803d");
  ctx.strokeStyle = grad;
  ctx.lineWidth = CELL - 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(74, 222, 128, 0.35)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(head.x, head.y);
  for (const c of centers.slice(1)) ctx.lineTo(c.x, c.y);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 蛇头：按朝向画双眼
  const d = DELTA[game.dir];
  const nx = -d.y; // 垂直于前进方向的单位向量
  const ny = d.x;
  ctx.fillStyle = "#052e16";
  for (const side of [-1, 1]) {
    const ex = head.x + d.x * CELL * 0.16 + nx * side * CELL * 0.17;
    const ey = head.y + d.y * CELL * 0.16 + ny * side * CELL * 0.17;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function App() {
  const { state, status, best, turn, restart, togglePause } = useSnakeGame(COLS, ROWS);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (canvasRef.current) drawBoard(canvasRef.current, state);
  }, [state]);

  const onTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: TouchEvent<HTMLCanvasElement>) => {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s) return;
    if (status === "over") {
      restart();
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      if (status === "idle") togglePause();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
    else turn(dy > 0 ? "down" : "up");
  };

  const speedLevel = Math.floor(state.score / 10) + 1;

  return (
    <main className="shell">
      <div className="card">
        <div className="title">
          <h1>贪吃蛇</h1>
          <span>React + Canvas</span>
        </div>

        <div className="hud">
          <div className="chip">
            <small>得分</small>
            <b>{state.score}</b>
          </div>
          <div className="chip">
            <small>最高分</small>
            <b>{Math.max(best, state.score)}</b>
          </div>
          <div className="chip">
            <small>速度</small>
            <b>Lv.{speedLevel}</b>
          </div>
        </div>

        <div className="board-wrap">
          <canvas
            ref={canvasRef}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          />
          <div className={`overlay${status === "running" ? " hidden" : ""}`}>
            {status === "idle" && (
              <>
                <h2>准备好了吗？</h2>
                <p>
                  方向键 / WASD 移动 · 吃苹果加分
                  <br />
                  手机上可滑动屏幕或使用下方按钮
                </p>
                <button className="btn" onClick={togglePause}>
                  开始游戏
                </button>
              </>
            )}
            {status === "paused" && (
              <>
                <h2>已暂停</h2>
                <p>按空格继续</p>
                <button className="btn" onClick={togglePause}>
                  继续
                </button>
              </>
            )}
            {status === "over" && (
              <>
                <h2>游戏结束</h2>
                <p>
                  本局得分 {state.score} · 长度 {state.snake.length}
                  {state.food.x < 0 ? " · 你把棋盘吃满了，通关！" : ""}
                  <br />
                  按回车或点击按钮再来一局
                </p>
                <button className="btn" onClick={restart}>
                  再来一局
                </button>
              </>
            )}
          </div>
        </div>

        <div className="controls">
          <button className="btn-ghost" onClick={togglePause}>
            {status === "paused" ? "▶ 继续" : "⏸ 暂停"}
          </button>
          <button className="btn-ghost" onClick={restart}>
            ↻ 重新开始
          </button>
        </div>

        <div className="dpad">
          <button className="up" aria-label="上" onClick={() => turn("up")}>{ARROW.up}</button>
          <button className="left" aria-label="左" onClick={() => turn("left")}>{ARROW.left}</button>
          <button className="down" aria-label="下" onClick={() => turn("down")}>{ARROW.down}</button>
          <button className="right" aria-label="右" onClick={() => turn("right")}>{ARROW.right}</button>
        </div>

        <p className="hint">
          <kbd>↑↓←→</kbd> / <kbd>WASD</kbd> 移动 · <kbd>空格</kbd> 暂停 · <kbd>回车</kbd> 重开
          —— 每吃一个苹果 +10 分，蛇会变长、速度也会变快
        </p>
      </div>
    </main>
  );
}
