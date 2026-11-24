# impl/ — 被测页运行槽位

judge/page.test.ts 的默认入口是 `../impl/src/App`。本目录放**当下被验收的那份实现**：

- 判红自测：把 `template-min/src/App.tsx` 拷入 `src/App.tsx`（空模板，可导入但不满足契约）
- 正式生成轮：codex 产出按 spec/task-spec.md 落 `src/App.tsx`
- 判绿自测不改本目录：judge 跑时以环境变量 `CH6_PAGE_ENTRY=../fixture/src/App` 直指 fixture

本目录内容是过程件，随轮次覆盖，不入正式清单。
