import { useCallback, useEffect, useRef, useState } from "react";
import { createGame, step, type Dir, type GameState } from "./engine";

const OPPOSITE: Record<Dir, Dir> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

const BEST_KEY = "snake-best-score";

export type Status = "idle" | "running" | "paused" | "over";

/** 每步间隔：随得分逐渐加速（每吃 1 个食物 -6ms，下限 70ms） */
export function tickInterval(score: number): number {
  return Math.max(70, 165 - Math.floor(score / 10) * 6);
}

function loadBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function useSnakeGame(cols = 20, rows = 20) {
  const [state, setState] = useState<GameState>(() => createGame(cols, rows));
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [best, setBest] = useState<number>(loadBest);

  const stateRef = useRef(state);
  stateRef.current = state;
  const queue = useRef<Dir[]>([]);

  const status: Status = state.over
    ? "over"
    : !started
      ? "idle"
      : paused
        ? "paused"
        : "running";

  // 游戏结束时结算最高分
  useEffect(() => {
    if (!state.over) return;
    setBest((prev) => {
      if (state.score <= prev) return prev;
      try {
        window.localStorage.setItem(BEST_KEY, String(state.score));
      } catch {
        /* 忽略隐私模式等存储失败 */
      }
      return state.score;
    });
  }, [state.over, state.score]);

  /** 主循环：每 tickInterval 推进一步 */
  useEffect(() => {
    if (status !== "running") return;
    const id = window.setInterval(() => {
      const dir = queue.current.shift() ?? stateRef.current.dir;
      setState((s) => step(s, dir));
    }, tickInterval(state.score));
    return () => window.clearInterval(id);
  }, [status, state.score]);

  /** 输入转向：维护最多 2 条待应用方向，过滤同向与 180° 掉头 */
  const turn = useCallback(
    (dir: Dir) => {
      const s = stateRef.current;
      if (s.over) return;
      if (!started) setStarted(true);
      setPaused(false);
      const effective = queue.current.length
        ? queue.current[queue.current.length - 1]
        : s.dir;
      if (dir === effective || OPPOSITE[dir] === effective) return;
      if (queue.current.length >= 2) return;
      queue.current.push(dir);
    },
    [started],
  );

  const restart = useCallback(() => {
    queue.current = [];
    setState(createGame(cols, rows));
    setPaused(false);
    setStarted(true);
  }, [cols, rows]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.over) return;
    if (!started) {
      setStarted(true);
      return;
    }
    setPaused((p) => !p);
  }, [started]);

  /** 键盘：方向键 / WASD 转向，空格暂停 / 开始，回车 / R 重开 */
  useEffect(() => {
    const KEY_DIR: Record<string, Dir> = {
      arrowup: "up",
      w: "up",
      arrowdown: "down",
      s: "down",
      arrowleft: "left",
      a: "left",
      arrowright: "right",
      d: "right",
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (KEY_DIR[k]) {
        e.preventDefault();
        turn(KEY_DIR[k]);
      } else if (k === " ") {
        e.preventDefault();
        if (stateRef.current.over) restart();
        else if (!started) setStarted(true);
        else setPaused((p) => !p);
      } else if (k === "enter" || k === "r") {
        if (stateRef.current.over) restart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turn, restart, started]);

  /** 切到后台时自动暂停，防止回来时猝死 */
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && started && !stateRef.current.over) setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [started]);

  return { state, status, best, turn, restart, togglePause };
}
