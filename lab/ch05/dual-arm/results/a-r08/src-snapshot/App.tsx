import { useCallback, useEffect, useRef } from "react";
import { DIR_DELTA, type Dir } from "./game/engine";
import { COLS, ROWS, speedLevelOf, useSnakeGame } from "./game/useSnakeGame";

const CELL = 24;
const BOARD = COLS * CELL;

const HEAD_RGB = [74, 222, 128] as const;
const TAIL_RGB = [21, 94, 54] as const;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function segColor(index: number, len: number): string {
  const t = len <= 1 ? 0 : index / (len - 1);
  const r = Math.round(lerp(HEAD_RGB[0], TAIL_RGB[0], t));
  const g = Math.round(lerp(HEAD_RGB[1], TAIL_RGB[1], t));
  const b = Math.round(lerp(HEAD_RGB[2], TAIL_RGB[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Dir,
): void {
  const d = DIR_DELTA[dir];
  const px = -d.y;
  const py = d.x;
  const forward = CELL * 0.16;
  const side = CELL * 0.17;
  const eyeR = CELL * 0.11;
  const pupilR = eyeR * 0.55;
  for (const s of [-1, 1]) {
    const ex = cx + d.x * forward + px * side * s;
    const ey = cy + d.y * forward + py * side * s;
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(ex + d.x * eyeR * 0.35, ey + d.y * eyeR * 0.35, pupilR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-900/80 px-2 py-2 text-center ring-1 ring-slate-700/60">
      <div className="text-[11px] tracking-wide text-slate-400">{label}</div>
      <div className="text-lg font-bold tabular-nums text-emerald-300">{value}</div>
    </div>
  );
}

function Overlay({
  emoji,
  title,
  desc,
  children,
}: {
  emoji: string;
  title: string;
  desc?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="absolute inset-2 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-slate-950/75 text-center backdrop-blur-sm">
      <div className="text-5xl drop-shadow">{emoji}</div>
      <h2 className="text-2xl font-black tracking-wide">{title}</h2>
      {desc ? <p className="max-w-[80%] text-sm text-slate-300">{desc}</p> : null}
      {children}
    </div>
  );
}

function PadButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className="h-12 rounded-xl bg-slate-800 text-xl font-bold text-slate-200 ring-1 ring-slate-700 transition hover:bg-slate-700 active:bg-emerald-500 active:text-slate-950"
    >
      {label}
    </button>
  );
}

const PHASE_TEXT: Record<string, string> = {
  ready: "待机",
  playing: "进行",
  paused: "暂停",
  over: "结束",
};

export default function App() {
  const {
    phase,
    score,
    best,
    length,
    newBest,
    gameRef,
    prevSnakeRef,
    getProgress,
    advance,
    start,
    resume,
    togglePause,
    restart,
    pushDir,
  } = useSnakeGame();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const dprRef = useRef(1);

  // 初始化画布（按设备像素比缩放，保证清晰）
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BOARD * dpr;
    canvas.height = BOARD * dpr;
    dprRef.current = dpr;
    ctxRef.current = canvas.getContext("2d");
  }, []);

  const draw = useCallback(
    (now: number) => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const game = gameRef.current;
      const prev = prevSnakeRef.current;
      const t = getProgress();

      ctx.save();
      ctx.scale(dprRef.current, dprRef.current);

      // 棋盘背景
      const bg = ctx.createLinearGradient(0, 0, BOARD, BOARD);
      bg.addColorStop(0, "#0b1322");
      bg.addColorStop(1, "#101f36");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, BOARD, BOARD);

      // 交错格
      ctx.fillStyle = "rgba(148, 197, 255, 0.035)";
      for (let y = 0; y < ROWS; y += 1) {
        for (let x = (y + 1) % 2; x < COLS; x += 2) {
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }

      // 食物（带脉动与光晕）
      if (game.food.x >= 0) {
        const pulse = 1 + Math.sin(now / 170) * 0.1;
        const cx = game.food.x * CELL + CELL / 2;
        const cy = game.food.y * CELL + CELL / 2;
        const r = CELL * 0.32 * pulse;
        ctx.save();
        ctx.shadowColor = "rgba(248, 113, 113, 0.85)";
        ctx.shadowBlur = 14;
        const food = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
        food.addColorStop(0, "#fecaca");
        food.addColorStop(0.45, "#f87171");
        food.addColorStop(1, "#dc2626");
        ctx.fillStyle = food;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.3, cy - r * 0.95, r * 0.4, r * 0.18, -0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 蛇身（尾→头绘制，带插值平滑）
      const snake = game.snake;
      const len = snake.length;
      for (let i = len - 1; i >= 0; i -= 1) {
        const to = snake[i];
        const from = prev[i] ?? prev[prev.length - 1] ?? to;
        const x = lerp(from.x, to.x, t) * CELL;
        const y = lerp(from.y, to.y, t) * CELL;
        const pad = i === 0 ? 1 : 2;
        if (i === 0) {
          ctx.save();
          ctx.shadowColor = "rgba(74, 222, 128, 0.6)";
          ctx.shadowBlur = 12;
        }
        ctx.fillStyle = segColor(i, len);
        roundRect(ctx, x + pad, y + pad, CELL - pad * 2, CELL - pad * 2, CELL * 0.3);
        ctx.fill();
        if (i === 0) ctx.restore();
      }

      // 蛇眼
      const head = snake[0];
      const headFrom = prev[0] ?? head;
      const hx = lerp(headFrom.x, head.x, t) * CELL + CELL / 2;
      const hy = lerp(headFrom.y, head.y, t) * CELL + CELL / 2;
      drawEyes(ctx, hx, hy, game.dir);

      ctx.restore();
    },
    [gameRef, prevSnakeRef, getProgress],
  );

  // 主循环：固定步长推进逻辑 + 每帧渲染
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      advance(dt);
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [advance, draw]);

  // 键盘控制
  useEffect(() => {
    const keyDir: Record<string, Dir> = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      s: "down",
      a: "left",
      d: "right",
      W: "up",
      S: "down",
      A: "left",
      D: "right",
    };
    const onKey = (e: KeyboardEvent) => {
      const dir = keyDir[e.key];
      if (dir) {
        e.preventDefault();
        pushDir(dir);
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (phase === "ready" || phase === "over") start();
        else togglePause();
      } else if (e.key === "p" || e.key === "P") {
        togglePause();
      } else if (e.key === "r" || e.key === "R") {
        restart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pushDir, start, togglePause, restart, phase]);

  // 触屏滑动控制
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let sx = 0;
    let sy = 0;
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => e.preventDefault();
    const onEnd = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) pushDir(dx > 0 ? "right" : "left");
      else pushDir(dy > 0 ? "down" : "up");
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
    };
  }, [pushDir]);

  return (
    <main className="flex min-h-screen select-none items-center justify-center bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 p-4 text-slate-100">
      <div className="flex w-full max-w-[520px] flex-col gap-4">
        <header className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-widest text-emerald-300 drop-shadow">
              🐍 贪吃蛇
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              方向键 / WASD 移动 · 空格暂停 · R 重开 · 手机可滑动
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] tracking-wide text-slate-400">最高分</div>
            <div className="text-2xl font-black tabular-nums text-amber-300">{best}</div>
          </div>
        </header>

        <section className="grid grid-cols-4 gap-2">
          <Stat label="分数" value={score} />
          <Stat label="长度" value={length} />
          <Stat label="速度" value={`x${speedLevelOf(score)}`} />
          <Stat label="状态" value={PHASE_TEXT[phase]} />
        </section>

        <div className="relative rounded-2xl bg-slate-900/80 p-2 ring-1 ring-slate-700/60 shadow-[0_0_48px_rgba(16,185,129,0.08)]">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full touch-none rounded-xl"
            aria-label="贪吃蛇游戏棋盘"
          />

          {phase === "ready" && (
            <Overlay emoji="🐍" title="准备开始" desc="吃掉食物不断变长，小心撞墙和咬到自己！">
              <button
                type="button"
                onClick={start}
                className="mt-1 rounded-xl bg-emerald-500 px-8 py-2.5 font-bold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400"
              >
                开始游戏
              </button>
            </Overlay>
          )}

          {phase === "paused" && (
            <Overlay emoji="⏸️" title="已暂停" desc="按空格或点击按钮继续">
              <button
                type="button"
                onClick={resume}
                className="mt-1 rounded-xl bg-emerald-500 px-8 py-2.5 font-bold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400"
              >
                继续
              </button>
            </Overlay>
          )}

          {phase === "over" && (
            <Overlay
              emoji={newBest ? "🏆" : "💀"}
              title={newBest ? "新纪录！" : "游戏结束"}
              desc={`本局得分 ${score} · 蛇身长度 ${length}`}
            >
              <button
                type="button"
                onClick={restart}
                className="mt-1 rounded-xl bg-emerald-500 px-8 py-2.5 font-bold text-slate-950 shadow-lg shadow-emerald-500/30 transition hover:bg-emerald-400"
              >
                再来一局
              </button>
            </Overlay>
          )}
        </div>

        <div className="flex justify-center gap-2">
          {phase === "playing" || phase === "paused" ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium ring-1 ring-slate-700 transition hover:bg-slate-700"
            >
              {phase === "playing" ? "⏸ 暂停" : "▶ 继续"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              restart();
            }}
            className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium ring-1 ring-slate-700 transition hover:bg-slate-700"
          >
            ↻ 重开
          </button>
        </div>

        <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
          <span />
          <PadButton label="↑" onClick={() => pushDir("up")} />
          <span />
          <PadButton label="←" onClick={() => pushDir("left")} />
          <PadButton label="↓" onClick={() => pushDir("down")} />
          <PadButton label="→" onClick={() => pushDir("right")} />
        </div>

        <footer className="pb-2 text-center text-xs text-slate-500">
          每吃一份食物 +10 分，速度逐渐加快；最高分自动保存在本地
        </footer>
      </div>
    </main>
  );
}
