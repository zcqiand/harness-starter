import { describe, expect, it } from "vitest";
import { createGame, isOppositeDir, step } from "./engine";

describe("snake engine", () => {
  it("初始状态合法", () => {
    const s = createGame(10, 10);
    expect(s.snake.length).toBe(3);
    expect(s.dir).toBe("right");
    expect(s.over).toBe(false);
    expect(s.score).toBe(0);
    expect(s.snake.some((c) => c.x === s.food.x && c.y === s.food.y)).toBe(false);
  });

  it("普通移动前进一格且长度不变", () => {
    const next = step(createGame(10, 10), "right");
    expect(next.snake[0]).toEqual({ x: 6, y: 5 });
    expect(next.snake.length).toBe(3);
    expect(next.score).toBe(0);
    expect(next.over).toBe(false);
  });

  it("撞墙结束且蛇头不出界", () => {
    let s = createGame(10, 10);
    for (let i = 0; i < 10 && !s.over; i += 1) s = step(s, "up");
    expect(s.over).toBe(true);
    expect(s.snake[0].y).toBeGreaterThanOrEqual(0);
  });

  it("吃到食物 +10 分、变长并生成新食物", () => {
    const base = createGame(10, 10);
    const s = { ...base, food: { x: base.snake[0].x + 1, y: base.snake[0].y } };
    const next = step(s, "right");
    expect(next.score).toBe(10);
    expect(next.snake.length).toBe(4);
    expect(next.snake.some((c) => c.x === next.food.x && c.y === next.food.y)).toBe(false);
  });

  it("开局反向移动会撞到身体", () => {
    expect(step(createGame(10, 10), "left").over).toBe(true);
  });

  it("isOppositeDir 判断正确", () => {
    expect(isOppositeDir("up", "down")).toBe(true);
    expect(isOppositeDir("left", "right")).toBe(true);
    expect(isOppositeDir("up", "right")).toBe(false);
  });
});
