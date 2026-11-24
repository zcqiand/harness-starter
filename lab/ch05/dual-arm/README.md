# ch5 双臂实验工程（dual-arm）

书 xr-know-022 第 5 章对照实验的实测工程：同一判定套件下，对比「自由提示词一句话」与「任务规约+断言」两种交付方式的成败差异。

## 实验设计（编排层锁定，改动须经编排层）

- 同一条契约：贪吃蛇（ch2 改写一/案例一）。
- 臂 A：自由提示词一句话，逐字取自 chapter-002.md §2.2 案例一的原始翻车提示词（`arm-a-prompt.txt`）。
- 臂 B：任务规约+断言（`spec/AGENTS.md` + `spec/task-spec.md`）。
- 判定：两臂共用 `judge/engine.test.ts`，三级逐轮记录：①build 过（tsc && vite build）②接口可接入（import 不报错）③行为断言全绿；轮次通过 = ③全绿；臂 A 接口不匹配记「无法自动验收」（ch2 短板一的实证）。
- 公平性红线：臂 A 轮次工作目录一律在 git 仓外（`%TEMP%\ch05dual\r{NN}\`）且向上无任何 AGENTS.md（codex 会向上找 git 仓根读 AGENTS.md，本仓根有一份）；臂 B 轮次目录根放 task-spec 附带的 AGENTS.md。

## 目录

```
dual-arm/
├── README.md            本文件
├── arm-a-prompt.txt     臂A 一句话提示词（逐字摘自 ch2 §2.2 案例一）
├── spec/task-spec.md    臂B 任务契约（judge 验收口径）
├── spec/AGENTS.md       臂B 轮次目录根规约（五节骨架与 04书籍目录.md 附录B 一致）
├── judge/engine.test.ts 两臂共用判定套件（接口用例 + 四条行为断言）
├── run_experiment.py    实验运行器（幂等可续跑）
├── template-min/        每轮工作目录的最小模板（不含任何现成游戏代码）
└── results/             回执镜像：{arm}-r{NN}/round.json + codex stdout 存档
```

## 运行

```
python run_experiment.py -a a -n 3 -s 1   # 臂A 第 1-3 轮
python run_experiment.py -a b -n 3 -s 1   # 臂B 第 1-3 轮
```

- 每轮工作目录：`%TEMP%\ch05dual\r{NN}\`，跑完回执拷回 `results/`。
- `node_modules` 用 junction（mklink /J）指向本仓根的 node_modules，不整份拷贝；工作目录内禁止 npm install。
- 幂等：`results/{arm}-r{NN}/round.json` 已存在的轮次自动跳过，可中断续跑。

## template-min

`package.json` / `vite.config.ts` / `tsconfig.json` / `index.html` / `src/main.tsx` / `src/App.tsx`——只含工程骨架，不含任何现成游戏代码；版本与本仓 package.json 一致（vite 6.3.5 / vitest 3.2.4 / typescript ~5.8.3，以实跑为准）。

## judge 三级判定

1. ①build：`npm run build`（tsc strict + vite build）
2. ②接口可接入：套件「接口可接入」用例（import 成功 + createGame/step 导出 + 初始态字段齐全）
3. ③行为断言：套件「行为1-4」（四方向撞墙立即结束 / 开局朝自身推进判结束 / 吃食物分数+10 且生成新食物 / 不穿墙）

失败类别：`构建失败（①）` / `接口无法接入（②）`，臂 A 记 `无法自动验收（接口不匹配）` / `行为断言未全绿（③）`。轮次通过 = ③全绿。
