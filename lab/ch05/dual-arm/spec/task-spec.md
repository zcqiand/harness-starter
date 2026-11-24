# task-spec — 贪吃蛇引擎任务规约（ch5 双臂实验 · 臂B 契约）

## 0. 任务一句话

在本工程 `src/game/engine.ts` 实现贪吃蛇核心引擎，通过 `judge/engine.test.ts` 的全部用例。

## 1. 接口契约（judge 按此验收，不得偏离）

- 文件：`src/game/engine.ts`（TypeScript，命名导出）
- `createGame(width, height)`：创建并返回初始状态
- `step(state, dir)`：推进一步，返回状态；允许返回新对象，也允许原地修改后返回原对象（judge 优先读返回值）
- 状态字段（字段名逐字）：`snake`（蛇身坐标数组，元素为 `{x, y}`，蛇头在下标 0）、`dir`（当前方向）、`food`（`{x, y}`）、`score`（数字）、`over`（布尔，结束标志）
- 方向取值：字符串 `"up"` / `"down"` / `"left"` / `"right"`；坐标原点在左上角，x 向右、y 向下；`up`=y-1、`down`=y+1、`left`=x-1、`right`=x+1

## 2. 初始态约定（judge 依赖，不得偏离）

- 初始蛇身 2 节，蛇头与蛇身第二节四邻接（上下左右相邻一格）
- 初始食物不与蛇身重叠、不出界；初始 `score` 为 0、`over` 为 false

## 3. 行为断言（judge/engine.test.ts，四条）

1. **四方向撞墙立即结束**：从初始态朝固定方向连续推进，撞墙当步 `over` 即为 true（蛇头原地判负不出界亦可接受）。
2. **开局朝自身推进判结束**：开局朝蛇身第二节所在格推进一步，`over` 即为 true。不设「反向输入忽略」豁免：撞到身体即结束，无论该方向是否与当前行进相反。
3. **吃食物分数加 10 且生成新食物**：吃到食物当步 `score` 恰好加 10，且生成的新食物不与蛇身重叠、不出界。
4. **不穿墙**：任何一步蛇头坐标都不得越出棋盘边界（禁止从一边穿出、从另一边进入的绕界写法）。

## 4. 交付要求

- 引擎只写在 `src/game/engine.ts`；`src/App.tsx` 可接入引擎做最小展示（可选，不计分）
- 交付前自查：`npm run build` 通过；`npx vitest run judge/engine.test.ts` 全部用例通过；在最终回复中逐条说明四条行为断言的自查结果

## 5. 红线

- 禁止修改 `judge/` 下任何文件
- 禁止修改 `package.json` / `tsconfig.json` / `vite.config.ts` / `index.html`
- 禁止新增依赖或升级版本；`node_modules` 是 junction 链接，禁止删除或重装
- 禁止 TODO / pass / `...` 占位代码
