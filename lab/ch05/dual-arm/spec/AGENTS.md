# 项目规约（AGENTS.md）

## 项目目标
实现贪吃蛇核心引擎并通过判定套件。完整任务契约见本目录 task-spec.md——动手前先完整读一遍，接口与行为断言以它为准。

## 技术栈与版本
TypeScript ~5.8.3 / Vite 6.3.5 / vitest 3.2.4 / Node v24（以 package.json 为准，禁止升级或新增依赖；node_modules 是 junction 链接，禁止删除或重装）。

## 目录与命名约定
引擎只写在 src/game/engine.ts；judge/ 是判定套件目录，只读；不要另建目录存放产物与日志。

## 红线（禁止事项）
- 不改 judge/ 下任何断言文件
- 不改 package.json / tsconfig.json / vite.config.ts / index.html
- 不新增依赖、不升级版本
- 不用 TODO / pass / ... 占位代码

## 验收标准
1. npm run build 通过（tsc strict + vite build）
2. npx vitest run judge/engine.test.ts 全部用例通过（接口可接入 + 四条行为断言全绿）
交付前逐条自查，并在最终回复中说明每条结果。
