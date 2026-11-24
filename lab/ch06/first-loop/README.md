# ch6 闭环工程（first-loop）

书 xr-know-022 第 6 章《第一个可验证项目》的实测工程：读者亲手跑通 规约→生成→断言→证据 全闭环。被测页 = 「计数看板」简易交互页（React 19 + Tailwind 4 + Vite，版本以本仓 `version-lock.json` 为唯一口径，2026-11-20 仓侧冻结）。

## 目录

```
first-loop/
├── README.md               本文件
├── spec/task-spec.md       任务规约（需求→接口/行为规约→验收标准；codex 生成轮的唯一契约）
├── judge/page.test.ts      判定套件（三级判定：①构建/渲染 ②接口/结构 ③行为断言1-5）
├── fixture/src/App.tsx     手写最小达标页——只作判绿自测，不冒充 codex 生成物
├── template-min/src/App.tsx 判红自测用空模板（可导入可渲染，不满足任何契约条款）
├── impl/                   被测页运行槽位（judge 默认入口 ../impl/src/App；内容随轮次覆盖）
└── _work/selftest/         判红绿两向自测回执（green-judge.json / red-judge.json）
```

## judge 入口契约

`judge/page.test.ts` 从环境变量 `CH6_PAGE_ENTRY` 读取被测模块路径（相对 judge/ 目录），默认 `../impl/src/App`。套件为实验冻结件，被测方不得修改；定版断言值与 spec §2.1 参数表逐字同步，改参必须两边同批改。

## 判红绿两向自测（本卡已实测跑过，回执在 _work/selftest/）

```
# 红向：空模板入槽（impl/src/App.tsx = template-min 副本），9/9 用例全红
npx vitest run --reporter=json --outputFile.json=lab/ch06/first-loop/_work/selftest/red-judge.json lab/ch06/first-loop/judge/page.test.ts

# 绿向：直指 fixture，9/9 用例全绿
CH6_PAGE_ENTRY=../fixture/src/App npx vitest run --reporter=json --outputFile.json=lab/ch06/first-loop/_work/selftest/green-judge.json lab/ch06/first-loop/judge/page.test.ts
```

自测统一用 `--reporter=json` 跑，覆盖 vite.config 里默认的 evidence reporter——自测运行不写入仓根 `evidence/latest.json`，证据落 `_work/selftest/`。

## codex 生成轮约定（编排臂执行，本卡不跑）

- codex 认证恢复后，生成轮工作目录按 ch5 `lab/ch05/dual-arm/` 先例：`%TEMP%` 下建轮目录、node_modules 用 junction（mklink /J）指向本仓根、工作目录根放轮级 AGENTS.md（五个二级节名与 ch5 清单5-5 逐字一致，模板见 `lab/ch05/dual-arm/spec/AGENTS.md`）
- 轮目录内契约文件落位：`spec/task-spec.md` + `judge/page.test.ts`（从本工程原样拷入），judge 默认入口 `../impl/src/App` 即指向轮内实现位
- 判定口径：三级逐轮记录（①`npm run build` ②接口/结构 ③行为断言）；轮次通过 = ③全绿
