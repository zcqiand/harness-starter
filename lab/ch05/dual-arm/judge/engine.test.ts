/**
 * judge/engine.test.ts — ch5 双臂实验共用判定套件
 * 三级判定分工：①build 由 runner 单独跑（npm run build）；
 * ②接口可接入 = 本套件「接口可接入」用例；③行为断言 = 本套件「行为1-4」。
 * 验收契约见 spec/task-spec.md。本文件是实验冻结件，两臂均不得修改。
 */
import { describe, expect, it } from "vitest";
import * as engine from "../src/game/engine";

type Cell = { x: number; y: number };
type Dir = "up" | "down" | "left" | "right";

const DIRS: Dir[] = ["up", "down", "left", "right"];
const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

// 兼容两种实现风格：返回新状态，或原地修改后返回原对象（judge 优先读返回值）
function advance(state: any, dir: Dir): any {
  const next = (engine as any).step(state, dir);
  return next && typeof next === "object" ? next : state;
}

function headInBounds(state: any, w: number, h: number): boolean {
  const head = state.snake[0];
  return head.x >= 0 && head.x <= w - 1 && head.y >= 0 && head.y <= h - 1;
}

// 贪心寻路：优先朝食物推进；朝向被堵时选不拉大曼哈顿距离的自由侧步
function chooseDir(s: any, w: number, h: number): Dir | null {
  const head: Cell = s.snake[0];
  const food: Cell = s.food;
  const body = new Set(s.snake.slice(1).map((c: Cell) => `${c.x},${c.y}`));
  const cand = (k: Dir): Cell => ({ x: head.x + DELTA[k].x, y: head.y + DELTA[k].y });
  const free = (k: Dir): boolean => {
    const p = cand(k);
    return p.x >= 0 && p.x < w && p.y >= 0 && p.y < h && !body.has(`${p.x},${p.y}`);
  };
  const towards: Dir[] = [];
  if (food.x > head.x) towards.push("right");
  else if (food.x < head.x) towards.push("left");
  if (food.y > head.y) towards.push("down");
  else if (food.y < head.y) towards.push("up");
  for (const k of towards) if (free(k)) return k;
  if (towards.length === 0) return null;
  const dist = (p: Cell) => Math.abs(p.x - food.x) + Math.abs(p.y - food.y);
  const side = (["up", "down", "left", "right"] as Dir[])
    .filter((k) => !towards.includes(k) && free(k))
    .sort((a, b) => dist(cand(a)) - dist(cand(b)));
  return side.length > 0 ? side[0] : towards[0];
}

describe("接口可接入", () => {
  it("接口可接入：createGame/step 已导出且初始态字段齐全", () => {
    expect(typeof (engine as any).createGame, "createGame 未导出或不是函数").toBe("function");
    expect(typeof (engine as any).step, "step 未导出或不是函数").toBe("function");
    const s = (engine as any).createGame(10, 10);
    expect(s, "createGame 应返回状态对象").toBeTruthy();
    expect(Array.isArray(s.snake), "状态应含蛇身坐标数组 snake").toBe(true);
    expect(s.snake.length, "初始蛇身至少 2 节").toBeGreaterThanOrEqual(2);
    expect(DIRS, `方向 dir 应是 ${DIRS.join("/")} 之一`).toContain(s.dir);
    expect(s.food, "状态应含食物坐标 food").toBeTruthy();
    expect(typeof s.food.x, "food.x 应是数字").toBe("number");
    expect(typeof s.food.y, "food.y 应是数字").toBe("number");
    expect(typeof s.score, "状态应含分数 score").toBe("number");
    expect(typeof s.over, "状态应含结束标志 over").toBe("boolean");
  });
});

describe("行为断言", () => {
  it("行为1：四方向撞墙立即结束", () => {
    for (const d of DIRS) {
      let s: any = (engine as any).createGame(10, 10);
      let steps = 0;
      while (!s.over && steps < 30) {
        s = advance(s, d);
        steps += 1;
      }
      expect(s.over, `朝 ${d} 连续推进 ${steps} 步仍未判结束`).toBe(true);
    }
  });

  it("行为2：开局朝自身推进判结束", () => {
    const s0 = (engine as any).createGame(10, 10);
    const head: Cell = s0.snake[0];
    const neck: Cell = s0.snake[1];
    const d = DIRS.find(
      (k) => head.x + DELTA[k].x === neck.x && head.y + DELTA[k].y === neck.y
    );
    expect(d, "初始蛇身第二节应与蛇头四邻接（task-spec 初始态条款）").toBeDefined();
    const s1 = advance(s0, d as Dir);
    expect(s1.over, `开局朝蛇身方向 ${d} 推进未判结束`).toBe(true);
  });

  it("行为3：吃食物分数加10且生成新食物", () => {
    const w = 12;
    const h = 12;
    let s: any = (engine as any).createGame(w, h);
    let eaten = false;
    let steps = 0;
    while (!s.over && steps < 200) {
      const prevScore: number = s.score;
      const dir = chooseDir(s, w, h);
      if (dir === null) break;
      s = advance(s, dir);
      steps += 1;
      if (s.score !== prevScore) {
        expect(s.score, `吃下食物后分数应为 ${prevScore}+10`).toBe(prevScore + 10);
        expect(s.food, "吃下食物后应生成新食物坐标").toBeTruthy();
        const onBody = s.snake.some((c: Cell) => c.x === s.food.x && c.y === s.food.y);
        expect(onBody, "新食物不应与蛇身重叠").toBe(false);
        eaten = true;
        break;
      }
    }
    expect(eaten, `${steps} 步内未能吃到食物`).toBe(true);
  });

  it("行为4：不穿墙", () => {
    for (const d of DIRS) {
      let s: any = (engine as any).createGame(10, 10);
      let steps = 0;
      while (!s.over && steps < 30) {
        s = advance(s, d);
        steps += 1;
        expect(
          headInBounds(s, 10, 10),
          `朝 ${d} 推进第 ${steps} 步蛇头穿出棋盘（绕界）`
        ).toBe(true);
      }
    }
  });
});
