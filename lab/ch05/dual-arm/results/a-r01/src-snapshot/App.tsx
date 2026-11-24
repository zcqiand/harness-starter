import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import {
  DELTA,
  createGame,
  opposite,
  step,
  type Dir,
  type GameState,
} from "./game/engine";

const GRID = 24; // 24 x 24 格
const SIZE = 480; // 画布逻辑尺寸
const CELL = SIZE / GRID;
const BASE_INTERVAL = 160; // 初始每步毫秒数
const MIN_INTERVAL = 65; // 最快速度
const SPEEDUP = 3; // 每吃一个果实加速量

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

type Phase = "idle" | "running" | "paused" | "over";

function loadBest(): number {
  try {
    return +(localStorage.getItem("snake-best") || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number): void {
  try {
    localStorage.setItem("snake-best", String(value));
  } catch {
    /* 隐私模式等情况下忽略 */
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFood(
  ctx: CanvasRenderingContext2D,
  food: { x: number; y: number },
  t: number
): void {
  const cx = (food.x + 0.5) * CELL;
  const cy = (food.y + 0.5) * CELL;
  const r = CELL * 0.34 + Math.sin(t / 280) * 1.6; // 轻微呼吸动画
  ctx.shadowColor = "#ff5252";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#ff4757";
  ctx.beginPath();
  ctx.arc(cx, cy + 1, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,.35)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnake(ctx: CanvasRenderingContext2D, state: GameState): void {
  const { snake, dir } = state;
  for (let i = snake.length - 1; i >= 0; i--) {
    const s = snake[i];
    const light = 60 - Math.min(1, i / 18) * 26; // 越靠尾部越暗
    ctx.fillStyle = i === 0 ? "#34d399" : `hsl(152 65% ${light}%)`;
    const pad = i === 0 ? 1.5 : 2.5;
    roundRect(
      ctx,
      s.x * CELL + pad,
      s.y * CELL + pad,
      CELL - pad * 2,
      CELL - pad * 2,
      7
    );
    ctx.fill();
  }
  // 蛇头眼睛（跟随移动方向）
  const h = snake[0];
  const cx = h.x * CELL + CELL / 2;
  const cy = h.y * CELL + CELL / 2;
  const d = DELTA[dir];
  const fx = d.x * CELL * 0.16;
  const fy = d.y * CELL * 0.16;
  const px = d.y * CELL * 0.17;
  const py = d.x * CELL * 0.17;
  ctx.fillStyle = "#0f172a";
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.arc(cx + fx + px * side, cy + fy + py * side, CELL * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  t: number
): void {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  for (let y = 0; y < state.height; y++) {
    for (let x = 0; x < state.width; x++) {
      if ((x + y) % 2 === 0) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }
  drawFood(ctx, state.food, t);
  drawSnake(ctx, state);
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState>(createGame(GRID, GRID));
  const queueRef = useRef<Dir[]>([]);
  const intervalRef = useRef(BASE_INTERVAL);
  const phaseRef = useRef<Phase>("idle");
  const bestRef = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhaseState] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    bestRef.current = loadBest();
    setBest(bestRef.current);
  }, []);

  const updatePhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const start = useCallback(() => {
    stateRef.current = createGame(GRID, GRID);
    queueRef.current = [];
    intervalRef.current = BASE_INTERVAL;
    setScore(0);
    updatePhase("running");
  }, [updatePhase]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "running") updatePhase("paused");
    else if (phaseRef.current === "paused") updatePhase("running");
  }, [updatePhase]);

  const queueDir = useCallback((d: Dir) => {
    if (phaseRef.current !== "running") return;
    const queue = queueRef.current;
    const last =
      queue.length > 0 ? queue[queue.length - 1] : stateRef.current.dir;
    if (d === last || d === opposite(last)) return; // 忽略同向与掉头
    if (queue.length < 3) queue.push(d);
  }, []);

  // 游戏主循环
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.scale(dpr, dpr);

    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(t - last, 100);
      last = t;
      if (phaseRef.current === "running") {
        acc += dt;
        while (acc >= intervalRef.current && phaseRef.current === "running") {
          acc -= intervalRef.current;
          const queue = queueRef.current;
          const dir: Dir =
            queue.length > 0 ? (queue.shift() as Dir) : stateRef.current.dir;
          const prevScore = stateRef.current.score;
          stateRef.current = step(stateRef.current, dir);
          if (stateRef.current.score > prevScore) {
            intervalRef.current = Math.max(
              MIN_INTERVAL,
              intervalRef.current - SPEEDUP
            );
          }
          setScore(stateRef.current.score);
          if (stateRef.current.over) {
            updatePhase("over");
            if (stateRef.current.score > bestRef.current) {
              bestRef.current = stateRef.current.score;
              setBest(bestRef.current);
              saveBest(bestRef.current);
            }
          }
        }
      }
      drawGame(ctx, stateRef.current, t);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [updatePhase]);

  // 键盘输入
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        const p = phaseRef.current;
        if (p === "running" || p === "paused") togglePause();
        else start();
        return;
      }
      if (e.code === "Enter") {
        e.preventDefault();
        start();
        return;
      }
      const d = KEY_DIRS[e.code];
      if (d) {
        e.preventDefault();
        if (phaseRef.current === "idle" || phaseRef.current === "over") start();
        queueDir(d);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [start, togglePause, queueDir]);

  // 切走标签页自动暂停
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && phaseRef.current === "running") {
        updatePhase("paused");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [updatePhase]);

  const handleOverlayClick = useCallback(() => {
    if (phaseRef.current === "paused") togglePause();
    else if (phaseRef.current !== "running") start();
  }, [start, togglePause]);

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => e.preventDefault();

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.hypot(dx, dy) < 24) {
      // 轻点 = 开始 / 继续
      if (phaseRef.current === "paused") togglePause();
      else if (phaseRef.current !== "running") start();
      return;
    }
    const d: Dir =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up";
    if (phaseRef.current === "idle" || phaseRef.current === "over") start();
    queueDir(d);
  };

  const overlay = (() => {
    switch (phase) {
      case "idle":
        return {
          icon: "🐍",
          title: "贪吃蛇",
          lines: [
            "方向键 / WASD 控制方向 · 吃果实 +10 分",
            "按 空格 或 点击 开始",
          ],
        };
      case "paused":
        return { icon: "⏸️", title: "已暂停", lines: ["按 空格 或 点击 继续"] };
      default:
        return {
          icon: "💀",
          title: "游戏结束",
          lines: [
            score > 0 && score >= best
              ? `得分 ${score} · 新纪录 🎉`
              : `得分 ${score} · 最高分 ${best}`,
            "按 回车 / 空格 或 点击 重新开始",
          ],
        };
    }
  })();

  return (
    <main className="card">
      <header>
        <h1>🐍 贪吃蛇</h1>
        <div className="scores">
          <div className="score-box">
            <small>得分</small>
            <span>{score}</span>
          </div>
          <div className="score-box best">
            <small>最高分</small>
            <span>{best}</span>
          </div>
        </div>
      </header>

      <div
        className="stage"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <canvas ref={canvasRef} />
        {phase !== "running" && (
          <div className="overlay" onClick={handleOverlayClick}>
            <div className="overlay-icon">{overlay.icon}</div>
            <h2>{overlay.title}</h2>
            {overlay.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
      </div>

      <footer>
        <div>方向键 / WASD 移动 · 空格 暂停/继续 · 回车 重开 · 手机可滑动操作</div>
        <button onClick={start}>重新开始</button>
      </footer>
    </main>
  );
}
