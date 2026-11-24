// @vitest-environment jsdom
/**
 * judge/page.test.ts — ch6《第一个可验证项目》判定套件
 * 三级判定分工：①构建/渲染 = 本套件「构建与渲染」（模块导入 + render 不抛错）；
 * tsc/vite 构建由 runner 单独跑（npm run build）；②接口/结构 = 本套件「接口与结构」；
 * ③交互行为 = 本套件「行为断言1-5」。验收契约见 spec/task-spec.md。
 * 被测页入口：环境变量 CH6_PAGE_ENTRY 指定模块路径（相对本文件），默认 ../impl/src/App；
 * 判绿自测指向 ../fixture/src/App，判红自测用默认槽位放置 template-min 空模板。
 * 本文件是实验冻结件，被测方不得修改。
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { dirname, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ENTRY = process.env.CH6_PAGE_ENTRY ?? "../impl/src/App";
const here = dirname(fileURLToPath(import.meta.url));
const mod: any = await import(pathToFileURL(resolve(here, ENTRY)).href);
const App: any = mod?.App;

// 定版断言值（与 spec/task-spec.md §2.1 参数表逐字同步；改参必须两边同批改）
const TITLE = "计数看板";
const INITIAL = "10";
const STEP = 5;
const MIN = 0;
const MAX = 50;
const INC_CAP = 20; // 行为5 寻找上限的点击上限：从 10 到 50 需 8 步，20 次内必达

afterEach(cleanup);

function mount(): HTMLElement {
  render(createElement(App));
  return screen.getByTestId("page-root");
}

function valueText(): string {
  return (screen.getByTestId("count-value").textContent ?? "").trim();
}

function btn(name: "btn-inc" | "btn-dec" | "btn-reset"): HTMLButtonElement {
  return screen.getByTestId(name) as HTMLButtonElement;
}

describe("构建与渲染（判定①）", () => {
  it("构建与渲染：模块可导入且 App 可无异常渲染", () => {
    expect(App, "被测模块应提供命名导出 App").toBeTruthy();
    expect(typeof App, "App 应是函数组件").toBe("function");
    const root = mount();
    expect(root, "render 应产出页面根元素").toBeTruthy();
  });
});

describe("接口与结构（判定②）", () => {
  it("结构1：六个 data-testid 元素齐全", () => {
    mount();
    for (const id of ["page-root", "page-title", "count-value", "btn-inc", "btn-dec", "btn-reset"]) {
      expect(screen.getByTestId(id), `应存在 data-testid="${id}" 元素`).toBeTruthy();
    }
  });

  it("结构2：文案契约——标题与三按钮文本", () => {
    mount();
    expect(
      (screen.getByTestId("page-title").textContent ?? "").trim(),
      "主标题文本应恰为定版 TITLE"
    ).toBe(TITLE);
    expect((btn("btn-inc").textContent ?? "").trim(), "增按钮文本应恰为 +").toBe("+");
    expect((btn("btn-dec").textContent ?? "").trim(), "减按钮文本应恰为 -").toBe("-");
    expect((btn("btn-reset").textContent ?? "").trim(), "重置按钮文本应恰为 重置").toBe("重置");
  });

  it("结构3：Tailwind 原子类契约——根含 min-h-screen，数值含 text-4xl", () => {
    const root = mount();
    expect(
      root.className.includes("min-h-screen"),
      "page-root 的 className 应含 min-h-screen"
    ).toBe(true);
    expect(
      screen.getByTestId("count-value").className.includes("text-4xl"),
      "count-value 的 className 应含 text-4xl"
    ).toBe(true);
  });
});

describe("行为断言（判定③）", () => {
  it("行为1：初始渲染数值为初始值且两增减按钮可用", () => {
    mount();
    expect(valueText(), "初始数值应为 INITIAL_COUNT").toBe(INITIAL);
    expect(btn("btn-dec").disabled, "初始态 btn-dec 不应禁用").toBe(false);
    expect(btn("btn-inc").disabled, "初始态 btn-inc 不应禁用").toBe(false);
  });

  it("行为2：+ 每次恰加 STEP", () => {
    mount();
    fireEvent.click(btn("btn-inc"));
    expect(valueText(), "点一次 + 后应加 STEP").toBe(String(10 + STEP));
    fireEvent.click(btn("btn-inc"));
    expect(valueText(), "再点一次 + 应累计加 STEP").toBe(String(10 + 2 * STEP));
  });

  it("行为3：− 每次恰减 STEP，到下限禁用且不再减小", () => {
    mount();
    fireEvent.click(btn("btn-dec"));
    expect(valueText(), "点一次 - 后应减 STEP").toBe(String(10 - STEP));
    fireEvent.click(btn("btn-dec"));
    expect(valueText(), "到下限时数值应为 MIN").toBe(String(MIN));
    expect(btn("btn-dec").disabled, "到下限后 btn-dec 应禁用").toBe(true);
    fireEvent.click(btn("btn-dec"));
    expect(valueText(), "禁用后点击数值不应再减小").toBe(String(MIN));
  });

  it("行为4：重置回到初始值并解除下限禁用", () => {
    mount();
    fireEvent.click(btn("btn-dec"));
    fireEvent.click(btn("btn-dec"));
    expect(btn("btn-dec").disabled, "前置：应已到达下限禁用态").toBe(true);
    fireEvent.click(btn("btn-reset"));
    expect(valueText(), "重置后应回到 INITIAL_COUNT").toBe(INITIAL);
    expect(btn("btn-dec").disabled, "重置后 btn-dec 应恢复可用").toBe(false);
  });

  it("行为5：到上限禁用 + 且不再增加", () => {
    mount();
    let clicks = 0;
    while (!btn("btn-inc").disabled && clicks < INC_CAP) {
      fireEvent.click(btn("btn-inc"));
      clicks += 1;
    }
    expect(btn("btn-inc").disabled, `${clicks} 次点击内 btn-inc 未进入禁用态`).toBe(true);
    expect(valueText(), "到上限时数值应为 MAX").toBe(String(MAX));
    fireEvent.click(btn("btn-inc"));
    expect(valueText(), "禁用后点击数值不应再增加").toBe(String(MAX));
  });
});
