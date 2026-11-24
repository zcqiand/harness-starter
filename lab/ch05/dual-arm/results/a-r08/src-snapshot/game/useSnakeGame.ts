import { useCallback, useRef, useState } from "react";
import {
  INITIAL_LENGTH,
  createGame,
  isOppositeDir,
  step,
  type Cell,
  type Dir,
  type GameState,
} from "./engine";

export type Phase = "ready" | "playing" | "paused" | "over";

export const COLS = 20;
export const ROWS = 20;
export const BASE_INTERVAL = 160;
export const MIN_INTERVAL = 70;
export const SPEED_UP_PER_FOOD = 4;
const BEST_STORAGE_KEY = "snake-best-v1";

/** 分数越高节奏越快 */
export function intervalOf(score: number): number {
  return Math.max(MIN_INTERVAL, BASE_INTERVAL - (score / 10) * SPEED_UP_PER_FOOD);
}

export function speedLevelOf(score: number): number {
  return Math.round((BASE_INTERVAL - intervalOf(score)) / SPEED_UP_PER_FOOD) + 1;
}

function loadBest(): number {
  try {
    const raw = window.localStorage.getItem(BEST_STORAGE_KEY);
    const value = raw === null ? Number.NaN : Number(raw);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function saveBest(value: number): void {
  try {
    window.localStorage.setItem(BEST_STORAGE_KEY, String(value));
  } catch {
    /* localStorage 不可用时静默忽略 */
  }
}

export interface SnakeGameApi {
  phase: Phase;
  score: number;
  best: number;
  length: number;
  newBest: boolean;
  gameRef: { current: GameState };
  prevSnakeRef: { current: Cell[] };
  /** 当前步内插值进度 0~1，用于平滑渲染 */
  getProgress: () => number;
  /** 推进固定步长的游戏逻辑（由渲染循环驱动） */
  advance: (dtMs: number) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  restart: () => void;
  pushDir: (dir: Dir) => void;
}

export function useSnakeGame(): SnakeGameApi {
  const gameRef = useRef<GameState>(createGame(COLS, ROWS));
  const prevSnakeRef = useRef<Cell[]>(gameRef.current.snake);
  const queueRef = useRef<Dir[]>([]);
  const phaseRef = useRef<Phase>("ready");
  const accRef = useRef(0);
  const bestRef = useRef<number>(loadBest());

  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [length, setLength] = useState(INITIAL_LENGTH);
  const [best, setBest] = useState(bestRef.current);
  const [newBest, setNewBest] = useState(false);

  const applyPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const restart = useCallback(() => {
    gameRef.current = createGame(COLS, ROWS);
    prevSnakeRef.current = gameRef.current.snake;
    queueRef.current = [];
    accRef.current = 0;
    setScore(0);
    setLength(INITIAL_LENGTH);
    setNewBest(false);
    applyPhase("playing");
  }, [applyPhase]);

  const start = useCallback(() => {
    const p = phaseRef.current;
    if (p === "playing") return;
    if (p === "paused") {
      accRef.current = 0;
      applyPhase("playing");
      return;
    }
    if (p === "over" || gameRef.current.over) {
      restart();
      return;
    }
    applyPhase("playing");
  }, [applyPhase, restart]);

  const pause = useCallback(() => {
    if (phaseRef.current === "playing") applyPhase("paused");
  }, [applyPhase]);

  const resume = useCallback(() => {
    if (phaseRef.current === "paused") {
      accRef.current = 0;
      applyPhase("playing");
    }
  }, [applyPhase]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") pause();
    else if (phaseRef.current === "paused") resume();
  }, [pause, resume]);

  const pushDir = useCallback(
    (dir: Dir) => {
      const p = phaseRef.current;
      if (p === "over") return;
      if (p === "paused") return;
      if (p === "ready") {
        accRef.current = 0;
        applyPhase("playing");
      }
      const last =
        queueRef.current.length > 0
          ? queueRef.current[queueRef.current.length - 1]
          : gameRef.current.dir;
      if (dir === last || isOppositeDir(dir, last)) return;
      if (queueRef.current.length >= 2) queueRef.current.shift();
      queueRef.current.push(dir);
    },
    [applyPhase],
  );

  const advance = useCallback(
    (dtMs: number) => {
      if (phaseRef.current !== "playing") return;
      accRef.current += dtMs;
      let guard = 0;
      while (phaseRef.current === "playing" && guard < 10) {
        const interval = intervalOf(gameRef.current.score);
        if (accRef.current < interval) break;
        accRef.current -= interval;
        guard += 1;

        const game = gameRef.current;
        let dir = game.dir;
        while (queueRef.current.length > 0) {
          const candidate = queueRef.current.shift() as Dir;
          if (candidate !== dir && !isOppositeDir(candidate, dir)) {
            dir = candidate;
            break;
          }
        }

        prevSnakeRef.current = game.snake;
        const next = step(game, dir);
        gameRef.current = next;
        setScore(next.score);
        setLength(next.snake.length);

        if (next.over) {
          accRef.current = 0;
          prevSnakeRef.current = next.snake;
          if (next.score > bestRef.current) {
            bestRef.current = next.score;
            setBest(next.score);
            setNewBest(true);
            saveBest(next.score);
          }
          applyPhase("over");
        }
      }
    },
    [applyPhase],
  );

  const getProgress = useCallback(() => {
    if (phaseRef.current === "ready" || phaseRef.current === "over") return 0;
    return Math.min(accRef.current / intervalOf(gameRef.current.score), 1);
  }, []);

  return {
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
    pause,
    resume,
    togglePause,
    restart,
    pushDir,
  };
}
