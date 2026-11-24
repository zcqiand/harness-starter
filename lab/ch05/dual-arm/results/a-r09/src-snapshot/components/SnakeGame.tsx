import { useCallback, useEffect, useRef, useState } from "react";
import {
  createGame,
  opposite,
  step,
  type Cell,
  type Dir,
  type GameState,
} from "../game/engine";

const COLS = 22;
const ROWS = 22;
const BASE_INTERVAL = 160; // 初始每步毫秒数
const MIN_INTERVAL = 70;
const SPEEDUP_PER_FOOD = 3;
const BEST_KEY = "snake-best-score";

type Phase = "ready" | "running" | "paused" | "over";

interface Snapshot {
  score: number;
  length: number;
  phase: Phase;
  won: boolean;
  newBest: boolean;
}

function loadBest(): number {
  try {
    return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState>(createGame(COLS, ROWS));
  const queueRef = useRef<Dir[]>([]);
  const phaseRef = useRef<Phase>("ready");
  const bestRef = useRef<number>(loadBest());
  const newBestRef = useRef(false);

  const [best, setBest] = useState(bestRef.current);
  const [snap, setSnap] = useState<Snapshot>({
    score: 0,
    length: gameRef.current.snake.length,
    phase: "ready",
    won: false,
    newBest: false,
  });

  /* ---------------- 绘制 ---------------- */

  const draw = useCallback((time: number) => {
    const canvas = canvasRef.current;
    const g = gameRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = canvas.clientWidth;
    if (canvas.width !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cell = size / g.width;
    const pad = cell * 0.12;

    // 棋盘底色 + 淡网格
    ctx.fillStyle = "#0a1322";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(120,160,220,0.07)";
    ctx.lineWidth = 1;
    for (let i = 1; i < g.width; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size, i * cell);
      ctx.stroke();
    }

    // 食物：带呼吸光效的果子
    if (g.food) {
      const pulse = 0.5 + 0.5 * Math.sin(time / 260);
      const fx = (g.food.x + 0.5) * cell;
      const fy = (g.food.y + 0.5) * cell;
      const r = cell * (0.3 + 0.04 * pulse);
      ctx.shadowColor = "#ff5d5d";
      ctx.shadowBlur = 10 + 8 * pulse;
      ctx.fillStyle = "#ff5d5d";
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd9d9";
      ctx.beginPath();
      ctx.arc(fx - r * 0.3, fy - r * 0.35, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蛇身：从头到尾亮度渐变；死亡后变红
    const n = g.snake.length;
    for (let i = n - 1; i >= 0; i--) {
      const c = g.snake[i];
      const t = n === 1 ? 0 : i / (n - 1);
      const light = 62 - 26 * t;
      ctx.fillStyle =
        g.over && !g.won ? `hsl(8 70% ${light}%)` : `hsl(146 70% ${light}%)`;
      roundRect(
        ctx,
        c.x * cell + pad,
        c.y * cell + pad,
        cell - pad * 2,
        cell - pad * 2,
        (cell - pad * 2) * 0.34,
      );
      ctx.fill();
    }

    // 蛇头高光 + 朝向眼睛
    const head = g.snake[0];
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    roundRect(
      ctx,
      head.x * cell + pad,
      head.y * cell + pad,
      cell - pad * 2,
      (cell - pad * 2) * 0.42,
      6,
    );
    ctx.fill();

    const eyeR = Math.max(1.4, cell * 0.07);
    ctx.fillStyle = "#0b1220";
    for (const e of eyePos(head, g.dir, cell)) {
      ctx.beginPath();
      ctx.arc(e.x, e.y, eyeR, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);

  /* ---------------- 主循环 ---------------- */

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const syncSnapshot = () => {
      const g = gameRef.current;
      if (g.over && g.score > bestRef.current) {
        bestRef.current = g.score;
        newBestRef.current = true;
        try {
          localStorage.setItem(BEST_KEY, String(g.score));
        } catch {
          /* 隐私模式下 localStorage 可能不可用，忽略 */
        }
        setBest(g.score);
      }
      const phase: Phase = g.over ? "over" : phaseRef.current;
      setSnap((s) =>
        s.score === g.score &&
        s.length === g.snake.length &&
        s.phase === phase &&
        s.won === g.won &&
        s.newBest === newBestRef.current
          ? s
          : {
              score: g.score,
              length: g.snake.length,
              phase,
              won: g.won,
              newBest: newBestRef.current,
            },
      );
    };

    const loop = (time: number) => {
      const dt = Math.min(100, time - last);
      last = time;

      const g = gameRef.current;
      const speedLevel = Math.floor(g.score / 10);
      const tick = Math.max(MIN_INTERVAL, BASE_INTERVAL - speedLevel * SPEEDUP_PER_FOOD);

      if (phaseRef.current === "running" && !g.over) {
        acc += dt;
        while (acc >= tick && phaseRef.current === "running" && !gameRef.current.over) {
          acc -= tick;
          gameRef.current = step(gameRef.current, queueRef.current.shift());
        }
        syncSnapshot();
      } else {
        acc = 0;
      }

      draw(time);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  /* ---------------- 操作 ---------------- */

  const start = useCallback(() => {
    if (phaseRef.current === "ready" && !gameRef.current.over) {
      phaseRef.current = "running";
    }
  }, []);

  const turn = useCallback(
    (dir: Dir) => {
      const g = gameRef.current;
      if (g.over || phaseRef.current === "paused") return;

      if (phaseRef.current === "ready") {
        phaseRef.current = "running";
      }

      // 以队列末尾（或当前朝向）为基准，禁止 180° 掉头
      const base = queueRef.current[queueRef.current.length - 1] ?? g.dir;
      if (dir === base || dir === opposite(base)) return;
      if (queueRef.current.length < 2) queueRef.current.push(dir);
    },
    [],
  );

  const togglePause = useCallback(() => {
    if (gameRef.current.over || phaseRef.current === "ready") return;
    phaseRef.current = phaseRef.current === "running" ? "paused" : "running";
    setSnap((s) => ({ ...s, phase: phaseRef.current }));
  }, []);

  const restart = useCallback(() => {
    gameRef.current = createGame(COLS, ROWS);
    queueRef.current = [];
    phaseRef.current = "ready";
    newBestRef.current = false;
    setSnap({
      score: 0,
      length: gameRef.current.snake.length,
      phase: "ready",
      won: false,
      newBest: false,
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const map: Record<string, Dir> = {
        arrowup: "up",
        w: "up",
        arrowdown: "down",
        s: "down",
        arrowleft: "left",
        a: "left",
        arrowright: "right",
        d: "right",
      };
      if (map[k]) {
        e.preventDefault();
        turn(map[k]);
      } else if (k === " ") {
        e.preventDefault();
        if (phaseRef.current === "ready") start();
        else togglePause();
      } else if (k === "r" || k === "enter") {
        e.preventDefault();
        restart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turn, togglePause, restart, start]);

  // 触屏滑动转向
  useEffect(() => {
    const el = canvasRef.current?.parentElement;
    if (!el) return;
    let sx = 0;
    let sy = 0;
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const onEnd = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
      else turn(dy > 0 ? "down" : "up");
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchend", onEnd);
    };
  }, [turn]);

  /* ---------------- 界面 ---------------- */

  const overlay =
    snap.phase === "ready" ? (
      <>
        <h2>贪吃蛇</h2>
        <p>
          方向键 / <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd> 控制方向
          <br />
          <kbd>空格</kbd> 暂停 · <kbd>R</kbd> 重新开始
          <br />
          手机上可以直接滑动屏幕
        </p>
        <button className="primary" onClick={start}>
          开始游戏
        </button>
      </>
    ) : snap.phase === "paused" ? (
      <>
        <h2>已暂停</h2>
        <p>按空格继续</p>
        <button className="primary" onClick={togglePause}>
          继续
        </button>
      </>
    ) : snap.phase === "over" ? (
      <>
        <h2>{snap.won ? "🎉 通关了！" : "游戏结束"}</h2>
        {snap.newBest && <span className="badge">新纪录！</span>}
        <p className="score-line">
          本局得分 <strong>{snap.score}</strong> · 最高分 {best}
        </p>
        <button className="primary" onClick={restart}>
          再来一局（R）
        </button>
      </>
    ) : null;

  return (
    <div className="app">
      <h1 className="title">
        <span className="dot" />
        贪吃蛇
      </h1>

      <div className="hud">
        <div className="stat">
          <div className="label">得分</div>
          <div className="value accent">{snap.score}</div>
        </div>
        <div className="stat">
          <div className="label">最高分</div>
          <div className="value">{best}</div>
        </div>
        <div className="stat">
          <div className="label">长度</div>
          <div className="value">{snap.length}</div>
        </div>
        <div className="stat">
          <div className="label">速度</div>
          <div className="value">{Math.floor(snap.score / 10) + 1}</div>
        </div>
      </div>

      <div className="board-wrap">
        <canvas ref={canvasRef} />
        <div className={`overlay ${snap.phase === "running" ? "hidden" : ""}`}>{overlay}</div>
      </div>

      <div className="controls">
        <button onClick={togglePause} disabled={snap.phase === "ready" || snap.phase === "over"}>
          {snap.phase === "paused" ? "继续" : "暂停"}
        </button>
        <button onClick={restart}>重新开始</button>
      </div>

      <div className="dpad">
        <button className="up" onClick={() => turn("up")} aria-label="上">
          ↑
        </button>
        <button className="left" onClick={() => turn("left")} aria-label="左">
          ←
        </button>
        <button className="down" onClick={() => turn("down")} aria-label="下">
          ↓
        </button>
        <button className="right" onClick={() => turn("right")} aria-label="右">
          →
        </button>
      </div>

      <p className="tips">吃到食物得 10 分，蛇身变长、速度渐增；撞墙或撞到自己即结束。</p>
    </div>
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function eyePos(head: Cell, dir: Dir, cell: number): Cell[] {
  const cx = (head.x + 0.5) * cell;
  const cy = (head.y + 0.5) * cell;
  const d = cell * 0.16;
  switch (dir) {
    case "up":
      return [
        { x: cx - d, y: cy - d },
        { x: cx + d, y: cy - d },
      ];
    case "down":
      return [
        { x: cx - d, y: cy + d },
        { x: cx + d, y: cy + d },
      ];
    case "left":
      return [
        { x: cx - d, y: cy - d },
        { x: cx - d, y: cy + d },
      ];
    case "right":
      return [
        { x: cx + d, y: cy - d },
        { x: cx + d, y: cy + d },
      ];
  }
}
