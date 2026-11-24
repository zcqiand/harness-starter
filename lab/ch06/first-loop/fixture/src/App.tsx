import { useState } from "react";

/**
 * ch6 fixture — 手写最小达标页，仅供 judge 判绿自测（目录名 fixture/ 明示），
 * 不冒充 codex 生成物。参数定版值见 spec/task-spec.md §2.1：
 * TITLE=计数看板 INITIAL_COUNT=10 STEP=5 MIN=0 MAX=50
 */
const TITLE = "计数看板";
const INITIAL_COUNT = 10;
const STEP = 5;
const MIN = 0;
const MAX = 50;

export function App() {
  const [count, setCount] = useState(INITIAL_COUNT);
  const inc = () => setCount((c) => Math.min(c + STEP, MAX));
  const dec = () => setCount((c) => Math.max(c - STEP, MIN));
  const reset = () => setCount(INITIAL_COUNT);

  return (
    <div data-testid="page-root" className="min-h-screen flex flex-col items-center justify-center gap-6">
      <h1 data-testid="page-title" className="text-2xl font-semibold">{TITLE}</h1>
      <p data-testid="count-value" className="text-4xl font-bold">{count}</p>
      <div className="flex gap-3">
        <button data-testid="btn-dec" onClick={dec} disabled={count <= MIN} className="px-4 py-2">-</button>
        <button data-testid="btn-inc" onClick={inc} disabled={count >= MAX} className="px-4 py-2">+</button>
        <button data-testid="btn-reset" onClick={reset} className="px-4 py-2">重置</button>
      </div>
    </div>
  );
}
