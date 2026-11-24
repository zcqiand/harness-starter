# 项目规约（AGENTS.md · 生成轮模板）

## 项目目标
按本目录 spec/task-spec.md 的契约实现「计数看板」页面并通过判定套件。完整任务契约见 spec/task-spec.md——动手前先完整读一遍，接口与行为断言以它为准。task-spec 中写作 `src/App.tsx` 的实现位，在本工程对应 `impl/src/App.tsx`（判定套件经默认入口 `../impl/src/App` 验收的就是它），起点是空模板，由你从零实现。

## 技术栈与版本
React ^19.1.0 / TypeScript ~5.8.3 / Vite ^6.3.5 / Tailwind ^4.1.7 / vitest ^3.2.4 / Node >=24（唯一口径 = 仓根 version-lock.json，2026-11-20 冻结，禁止升级或新增依赖；node_modules 是 junction 链接，禁止删除或重装）。

## 目录与命名约定
页面实现只写在 impl/src/App.tsx（judge 只认其命名导出 `App`）；judge/ 与 spec/ 是契约目录，只读；不要另建目录存放产物与日志。

## 红线（禁止事项）
- 不改 judge/ 下任何断言文件
- 不改 package.json / tsconfig.json / vite.config.ts / index.html
- 不新增依赖、不升级版本
- 不用 TODO / pass / ... 占位代码

## 验收标准
1. npm run build 通过（tsc strict + vite build）
2. npx vitest run judge/page.test.ts 全部用例通过（构建与渲染 + 三条结构断言 + 五条行为断言全绿）
交付前逐条自查，并在最终回复中说明每条结果。
