# task-spec — 计数看板页任务规约（ch6《第一个可验证项目》· 验收契约）

## 0. 任务一句话

在本工程 `src/App.tsx` 实现一个 React 19 + Tailwind 4 的「计数看板」简易交互页，通过 `judge/page.test.ts` 的全部用例。

## 1. 需求（页面做什么）

读者打开页面，看到一个大号数字的计数看板：可以点「+」按步长增加、点「-」按步长减少、点「重置」回到初始值；计数到达下限时「-」按钮禁用且数值不再减小，到达上限时「+」按钮禁用且数值不再增加。所有交互点击后立即生效，无网络请求、无定时器。

## 2. 接口契约（judge 按此验收，不得偏离）

- 文件：`src/App.tsx`（TypeScript，React 函数组件，命名导出 `App`；是否附带 default export 不作要求）
- 组件无 props；计数状态由组件内部管理（React `useState` 或等价机制，judge 不感知实现方式，只感知渲染结果）
- 版本：技术栈与依赖版本以本仓 `version-lock.json` 为唯一口径（2026-11-20 仓侧实测冻结）：react ^19.1.0 / react-dom ^19.1.0 / typescript ~5.8.3 / vite ^6.3.5 / tailwindcss ^4.1.7 / vitest ^3.2.4 / @testing-library/react ^16.3.2 / jsdom ^29.1.1 / node >=24.15。禁新增依赖、禁升版。

### 2.1 参数表（定版值；judge 断言值与此表逐字同步）

| 参数 | 定版值 | 含义 |
|------|--------|------|
| `TITLE` | `计数看板` | 页面主标题文案 |
| `INITIAL_COUNT` | `10` | 初始计数与重置目标值 |
| `STEP` | `5` | 单次增减步长 |
| `MIN` | `0` | 下限；计数等于下限时「-」禁用 |
| `MAX` | `50` | 上限；计数等于上限时「+」禁用 |

### 2.2 渲染元素契约（字段名逐字）

| 元素 | `data-testid` | 文本契约 | 样式契约（Tailwind 原子类） |
|------|---------------|----------|------------------------------|
| 页面根元素 | `page-root` | 无要求 | `className` 必含 `min-h-screen` |
| 主标题 | `page-title` | 恰为 `TITLE` 定版值 | 无要求 |
| 数值显示 | `count-value` | 计数的十进制字符串，无前缀、无后缀、无千分位 | `className` 必含 `text-4xl` |
| 增按钮 | `btn-inc` | 恰为 `+`（ASCII） | 无要求 |
| 减按钮 | `btn-dec` | 恰为 `-`（ASCII） | 无要求 |
| 重置按钮 | `btn-reset` | 恰为 `重置` | 无要求 |

- 交互语义：点击 `btn-inc` 计数 `+STEP`（不超过 `MAX`）；点击 `btn-dec` 计数 `-STEP`（不低于 `MIN`）；点击 `btn-reset` 计数回到 `INITIAL_COUNT`。
- 禁用语义：`count <= MIN` 时 `btn-dec` 呈 disabled；`count >= MAX` 时 `btn-inc` 呈 disabled；其余状态两按钮均可用；`btn-reset` 恒可用。

## 3. 结构断言（judge/page.test.ts「接口与结构」，三条）

1. **五要素齐全**：`page-root` / `page-title` / `count-value` / `btn-inc` / `btn-dec` / `btn-reset` 六个 `data-testid` 元素渲染后均可按 testid 查到。
2. **文案契约**：标题文本等于 `TITLE` 定版值；三个按钮文本恰为 `+` / `-` / `重置`。
3. **Tailwind 原子类契约**：`page-root` 的 `className` 含 `min-h-screen`；`count-value` 的 `className` 含 `text-4xl`。

## 4. 行为断言（judge/page.test.ts「行为断言」，五条）

1. **初始渲染**：`count-value` 文本为 `10`；`btn-inc` / `btn-dec` 均呈可用（`INITIAL_COUNT` 严格介于 `MIN` 与 `MAX` 之间）。
2. **增步长**：点一次 `btn-inc` 文本变 `15`；再点一次变 `20`（每次恰加 `STEP`，不跳变）。
3. **减步长与下限**：点一次 `btn-dec` 变 `5`；再点一次变 `0`；此时 `btn-dec` 呈 disabled；在其 disabled 前提下再触发一次点击，文本仍为 `0`。
4. **重置**：从下限态点 `btn-reset`，文本回到 `10`，且 `btn-dec` 恢复可用。
5. **上限**：从初始态连续点 `btn-inc` 至其呈 disabled（20 次内必达），此时文本为 `50`；再触发一次点击，文本仍为 `50`。

## 5. 交付要求

- 页面实现只写在 `src/App.tsx`；允许为组织样式新增同目录辅助组件文件，但 judge 只从 `src/App.tsx` 的命名导出 `App` 验收
- 交付前自查：`npm run build` 通过；`npx vitest run judge/page.test.ts` 全部用例通过；在最终回复中逐条说明 §3 三条结构断言与 §4 五条行为断言的自查结果

## 6. 红线

- 禁止修改 `judge/`、`fixture/`、`template-min/` 下任何文件
- 禁止修改 `package.json` / `tsconfig.json` / `vite.config.ts` / `index.html`
- 禁止新增依赖或升级版本；`node_modules` 是 junction 链接的，禁止删除或重装
- 禁止 TODO / pass / `...` 占位代码
- 禁止把计数渲染成非十进制数字符串（加前缀、后缀、单位、千分位都算偏离）

## 7. 参数化再跑（批量手法的事实底座）

同一份规约改 §2.1 参数表的值（如 `INITIAL_COUNT=0`、`STEP=1`、`TITLE=步数看板`）即得新的一单；改参时 judge 中的定版断言值必须与新参数同批同步，否则断言与规约失配。两条禁令：禁把这一手法称为「模板库」；禁在 `MIN >= MAX` 或 `INITIAL_COUNT` 越出 `[MIN, MAX]` 的参数组合上开单（judge 会拒判这类失配契约）。
