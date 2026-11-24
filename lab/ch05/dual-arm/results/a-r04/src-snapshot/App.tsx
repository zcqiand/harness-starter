import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createGame, isOpposite, step, type Dir, type GameState } from "./game/engine";

const COLS = 21;
const ROWS = 21;
const BASE_INTERVAL = 160;
const MIN_INTERVAL = 75;
const STORAGE_BEST = "neon-snake-best";
const STORAGE_MUTED = "neon-snake-muted";
const POINTS_PER_FOOD = 10;
const INITIAL_LENGTH = 3;

type Status = "idle" | "running" | "paused" | "over";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  life: number;
  text: string;
}

const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const KEY_DIR: Record<string, Dir> = {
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

const EAT_COLORS = ["#5eead4", "#22d3ee", "#a7f3d0", "#fbbf24", "#fb7185"];

function readBest(): number {
  try {
    const raw = localStorage.getItem(STORAGE_BEST);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_MUTED) === "1";
  } catch {
    return false;
  }
}

function persist(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 隐私模式下忽略 */
  }
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function burst(list: Particle[], cx: number, cy: number): void {
  for (let i = 0; i < 20; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.02 + Math.random() * 0.13;
    list.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      max: 1,
      size: 0.07 + Math.random() * 0.16,
      color: EAT_COLORS[Math.floor(Math.random() * EAT_COLORS.length)],
    });
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState>(createGame(COLS, ROWS));
  const statusRef = useRef<Status>("idle");
  const queueRef = useRef<Dir[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const popupsRef = useRef<Popup[]>([]);
  const shakeRef = useRef(0);
  const speedRef = useRef(BASE_INTERVAL);
  const bestRef = useRef(readBest());
  const mutedRef = useRef(readMuted());
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const tickRef = useRef<() => void>(() => {});
  const drawRef = useRef<(now: number) => void>(() => {});

  const [status, setStatus] = useState<Status>("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(bestRef.current);
  const [muted, setMuted] = useState(mutedRef.current);

  const updateStatus = useCallback((next: Status) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const tone = useCallback(
    (freq: number, duration: number, type: OscillatorType, gain: number, slideTo?: number) => {
      if (mutedRef.current) return;
      try {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        if (!audioRef.current) audioRef.current = new Ctor();
        const ac = audioRef.current;
        if (ac.state === "suspended") void ac.resume();
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(gain, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.05);
      } catch {
        /* 音频不可用时静默降级 */
      }
    },
    []
  );

  const resetGame = useCallback(() => {
    gameRef.current = createGame(COLS, ROWS);
    queueRef.current = [];
    particlesRef.current = [];
    popupsRef.current = [];
    shakeRef.current = 0;
    speedRef.current = BASE_INTERVAL;
    setScore(0);
  }, []);

  const start = useCallback(() => {
    resetGame();
    updateStatus("running");
    tone(520, 0.12, "sine", 0.04, 780);
  }, [resetGame, tone, updateStatus]);

  const togglePause = useCallback(() => {
    if (statusRef.current === "running") updateStatus("paused");
    else if (statusRef.current === "paused") updateStatus("running");
  }, [updateStatus]);

  const primaryAction = useCallback(() => {
    const current = statusRef.current;
    if (current === "running") updateStatus("paused");
    else if (current === "paused") updateStatus("running");
    else start();
  }, [start, updateStatus]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    persist(STORAGE_MUTED, next ? "1" : "0");
  }, []);

  const tick = useCallback(() => {
    const game = gameRef.current;
    if (game.over) return;

    const queue = queueRef.current;
    let dir: Dir = game.dir;
    while (queue.length > 0) {
      const candidate = queue.shift() as Dir;
      if (candidate !== dir && !isOpposite(candidate, dir)) {
        dir = candidate;
        break;
      }
    }

    const prevScore = game.score;
    const next = step(game, dir);
    gameRef.current = next;

    if (next.score !== prevScore) {
      const gained = next.score - prevScore;
      setScore(next.score);
      if (next.score > bestRef.current) {
        bestRef.current = next.score;
        setBest(next.score);
        persist(STORAGE_BEST, String(next.score));
      }
      burst(particlesRef.current, game.food.x + 0.5, game.food.y + 0.5);
      popupsRef.current.push({
        x: game.food.x + 0.5,
        y: game.food.y + 0.3,
        life: 1,
        text: `+${gained}`,
      });
      shakeRef.current = 5;
      tone(660, 0.1, "triangle", 0.05, 1040);
      speedRef.current = Math.max(
        MIN_INTERVAL,
        BASE_INTERVAL - Math.floor(next.score / 50) * 10
      );
    }

    if (next.over) {
      updateStatus("over");
      shakeRef.current = 14;
      tone(240, 0.4, "sawtooth", 0.045, 55);
    }
  }, [tone, updateStatus]);

  const draw = useCallback((now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW < 10 || cssH < 10) return;

    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const game = gameRef.current;
    const pad = 8;
    const cell = Math.min((cssW - pad * 2) / COLS, (cssH - pad * 2) / ROWS);
    const bw = cell * COLS;
    const bh = cell * ROWS;
    let ox = (cssW - bw) / 2;
    let oy = (cssH - bh) / 2;

    const shake = shakeRef.current;
    if (shake > 0.2) {
      ox += (Math.random() - 0.5) * shake;
      oy += (Math.random() - 0.5) * shake;
      shakeRef.current = shake * 0.86;
    } else {
      shakeRef.current = 0;
    }

    ctx.save();
    roundedRect(ctx, ox, oy, bw, bh, 18);
    ctx.fillStyle = "rgba(9, 15, 30, 0.55)";
    ctx.fill();
    ctx.clip();

    // 棋盘底纹
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = "rgba(120, 170, 255, 0.035)";
          ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
    }
    ctx.fillStyle = "rgba(150, 190, 255, 0.07)";
    for (let y = 1; y < ROWS; y += 1) {
      for (let x = 1; x < COLS; x += 1) {
        ctx.beginPath();
        ctx.arc(ox + x * cell, oy + y * cell, Math.max(0.6, cell * 0.032), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 食物
    if (game.food.x >= 0) {
      const fx = ox + (game.food.x + 0.5) * cell;
      const fy = oy + (game.food.y + 0.5) * cell;
      const pulse = 1 + Math.sin(now / 240) * 0.1;
      const r = cell * 0.32 * pulse;

      const glow = ctx.createRadialGradient(fx, fy, r * 0.2, fx, fy, r * 3);
      glow.addColorStop(0, "rgba(251, 113, 133, 0.5)");
      glow.addColorStop(0.5, "rgba(251, 113, 133, 0.16)");
      glow.addColorStop(1, "rgba(251, 113, 133, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, r * 3, 0, Math.PI * 2);
      ctx.fill();

      const orb = ctx.createRadialGradient(fx - r * 0.35, fy - r * 0.4, r * 0.1, fx, fy, r);
      orb.addColorStop(0, "#fff1f2");
      orb.addColorStop(0.4, "#fda4af");
      orb.addColorStop(1, "#e11d48");
      ctx.fillStyle = orb;
      ctx.shadowColor = "rgba(244, 63, 94, 0.9)";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(fx - r * 0.32, fy - r * 0.36, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.fill();

      const ringR = cell * 0.46 * (1 + Math.sin(now / 400) * 0.06);
      ctx.beginPath();
      ctx.arc(fx, fy, ringR, now / 700, now / 700 + Math.PI * 1.2);
      ctx.strokeStyle = "rgba(253, 164, 175, 0.45)";
      ctx.lineWidth = Math.max(1, cell * 0.035);
      ctx.stroke();
    }

    // 蛇
    const pts = game.snake.map((c) => ({
      x: ox + (c.x + 0.5) * cell,
      y: oy + (c.y + 0.5) * cell,
    }));
    const headPt = pts[0];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, cell * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = "#5eead4";
      ctx.shadowColor = "rgba(45, 212, 191, 0.6)";
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      const tailPt = pts[pts.length - 1];
      const grad = ctx.createLinearGradient(headPt.x, headPt.y, tailPt.x, tailPt.y);
      grad.addColorStop(0, "#c8fff2");
      grad.addColorStop(0.35, "#4de3c8");
      grad.addColorStop(1, "#0e7c86");

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = "rgba(3, 40, 40, 0.85)";
      ctx.lineWidth = cell * 0.82;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = grad;
      ctx.lineWidth = cell * 0.66;
      ctx.shadowColor = "rgba(45, 212, 191, 0.55)";
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // 眼睛
    const v = DIR_VEC[game.dir];
    const perpX = -v.y;
    const perpY = v.x;
    const eyeBaseX = headPt.x + v.x * cell * 0.16;
    const eyeBaseY = headPt.y + v.y * cell * 0.16;
    for (const side of [-1, 1]) {
      const cx = eyeBaseX + perpX * cell * 0.2 * side;
      const cy = eyeBaseY + perpY * cell * 0.2 * side;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.135, 0, Math.PI * 2);
      ctx.fillStyle = "#032b2b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + v.x * cell * 0.045, cy + v.y * cell * 0.045, cell * 0.06, 0, Math.PI * 2);
      ctx.fillStyle = "#eafffb";
      ctx.fill();
    }

    if (game.over) {
      ctx.fillStyle = "rgba(244, 63, 94, 0.07)";
      ctx.fillRect(ox, oy, bw, bh);
    }

    // 粒子
    const particles = particlesRef.current;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.97;
      p.vy = p.vy * 0.97 + 0.0018;
      p.life -= 0.026;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.max);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(ox + p.x * cell, oy + p.y * cell, p.size * cell * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 飘分
    const popups = popupsRef.current;
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.life -= 0.02;
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (const p of popups) {
      const alpha = Math.max(0, Math.min(1, p.life * 1.6));
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.max(12, cell * 0.62)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(4, 12, 20, 0.8)";
      ctx.strokeText(p.text, ox + p.x * cell, oy + p.y * cell - (1 - p.life) * cell * 0.9);
      ctx.fillStyle = "#fbbf24";
      ctx.fillText(p.text, ox + p.x * cell, oy + p.y * cell - (1 - p.life) * cell * 0.9);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    roundedRect(ctx, ox, oy, bw, bh, 18);
    ctx.strokeStyle = "rgba(120, 200, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, []);

  useEffect(() => {
    tickRef.current = tick;
    drawRef.current = draw;
  }, [tick, draw]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const loop = (now: number) => {
      const dt = Math.min(120, now - last);
      last = now;
      if (statusRef.current === "running") {
        acc += dt;
        let guard = 0;
        while (acc >= speedRef.current && guard < 6) {
          acc -= speedRef.current;
          tickRef.current();
          guard += 1;
        }
        if (guard >= 6) acc = 0;
      } else {
        acc = 0;
      }
      drawRef.current(now);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const dir = KEY_DIR[event.key];
      if (dir) {
        event.preventDefault();
        if (statusRef.current === "idle" || statusRef.current === "over") start();
        if (statusRef.current === "running") queueRef.current.push(dir);
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        primaryAction();
        return;
      }
      if (event.key === "p" || event.key === "P" || event.key === "Escape") {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [primaryAction, start, togglePause]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // 点在按钮上时交给按钮本身处理，避免与点击事件重复触发
    if ((event.target as HTMLElement).closest("button")) return;
    touchRef.current = { x: event.clientX, y: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = touchRef.current;
    touchRef.current = null;
    if ((event.target as HTMLElement).closest("button")) return;
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      if (statusRef.current !== "running") primaryAction();
      return;
    }
    const dir: Dir =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    if (statusRef.current === "idle" || statusRef.current === "over") start();
    if (statusRef.current === "running") queueRef.current.push(dir);
  };

  const length = INITIAL_LENGTH + Math.floor(score / POINTS_PER_FOOD);
  const primaryLabel =
    status === "running" ? "暂停" : status === "paused" ? "继续" : status === "over" ? "再来一局" : "开始游戏";

  return (
    <div className="app">
      <div className="aurora aurora-a" aria-hidden="true" />
      <div className="aurora aurora-b" aria-hidden="true" />

      <main className="shell">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <span className="brand-dot dot-1" />
              <span className="brand-dot dot-2" />
              <span className="brand-dot dot-3" />
            </div>
            <div className="brand-text">
              <h1>贪吃蛇</h1>
              <p>NEON SNAKE</p>
            </div>
          </div>

          <div className="stats">
            <div className="stat">
              <span className="stat-label">分数</span>
              <span className="stat-value" key={score}>
                {score}
              </span>
            </div>
            <div className={score > 0 && score === best ? "stat stat-best" : "stat"}>
              <span className="stat-label">最高</span>
              <span className="stat-value">{best}</span>
            </div>
            <div className="stat">
              <span className="stat-label">长度</span>
              <span className="stat-value">{length}</span>
            </div>
          </div>
        </header>

        <div
          className="board-wrap"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          <canvas
            ref={canvasRef}
            className="board"
            role="img"
            aria-label="贪吃蛇棋盘"
          />

          {status !== "running" && (
            <div className="overlay">
              {status === "idle" && (
                <>
                  <span className="kicker">READY</span>
                  <h2 className="overlay-title">准备好了吗？</h2>
                  <p className="overlay-desc">
                    吃掉粉色光点让蛇变长，
                    <br />
                    别撞墙，也别咬到自己。
                  </p>
                  <button className="btn btn-primary" onClick={start}>
                    开始游戏
                  </button>
                  <span className="overlay-hint">按 ↑ ↓ ← → 也能直接开始</span>
                </>
              )}

              {status === "paused" && (
                <>
                  <span className="kicker">PAUSED</span>
                  <h2 className="overlay-title">已暂停</h2>
                  <p className="overlay-desc">喘口气，蛇会在这里等你。</p>
                  <button className="btn btn-primary" onClick={primaryAction}>
                    继续
                  </button>
                  <span className="overlay-hint">空格 或 P 键继续</span>
                </>
              )}

              {status === "over" && (
                <>
                  <span className="kicker kicker-danger">GAME OVER</span>
                  <h2 className="overlay-title">撞到了</h2>
                  <div className="overlay-score">
                    <span className="overlay-score-label">本局得分</span>
                    <span className="overlay-score-value">{score}</span>
                  </div>
                  <p className="overlay-desc">
                    {score > 0 && score >= best ? "新纪录！这条蛇记住了你。" : "再试一次，绕开自己的尾巴。"}
                  </p>
                  <button className="btn btn-primary" onClick={start}>
                    再来一局
                  </button>
                  <span className="overlay-hint">按 空格 或方向键重开</span>
                </>
              )}
            </div>
          )}
        </div>

        <footer className="controls">
          <button className="btn btn-primary" onClick={primaryAction}>
            {primaryLabel}
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => {
              resetGame();
              updateStatus("idle");
            }}
          >
            重开一局
          </button>
          <button
            className="btn btn-icon"
            onClick={toggleMute}
            aria-label={muted ? "开启音效" : "关闭音效"}
            title={muted ? "开启音效" : "关闭音效"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </footer>

        <p className="footnote">
          方向键 / WASD 移动 · 空格 开始与暂停 · 触屏滑动转向
        </p>
      </main>
    </div>
  );
}
