# harness-starter

[English](README.md) | [简体中文](README.zh-CN.md) | 繁體中文 | [日本語](README.ja.md)

書《Harness 工程：Codex 智慧遊戲開發入門》（xr-know-022）配套倉——讀者第一塊 Harness 實驗田。

| 欄位 | 值 |
|---|---|
| 繫結章節 | ch4 環境搭建 / ch5 Harness 入門 / ch6 第一個可驗證專案 |
| 技術棧 | TypeScript + React 19 + Tailwind 4 + Vite；ch4 側 Shell/Node 指令碼 |
| 測試 | vitest（無 Key 無網全綠） |
| 狀態 | 骨架（2026-11-18 建倉；遊戲邏輯隨書稿章節逐批灌入） |

## 快速開始

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # 本地起页
npm run build    # tsc strict + vite 构建门
npm test         # vitest 断言门
node scripts/doctor.mjs   # 工具链体检：Node / Python / Godot
```

## 目錄速覽

- `scripts/` —— ch4 工具鏈指令碼（體檢 / 備份 / 專案切換）
- `lab/` —— ch5 雙臂對比實驗載體（隨 ch5 章節落）
- `src/` —— ch6 可驗證專案（貪吃蛇進階頁面骨架已立，邏輯隨章節灌）

工程紀律見 [CLAUDE.md](CLAUDE.md)。

## 配套書籍及章節對映

> 同一案例倉後續接入其他書籍時，在此節下新增書籍小節。

### 書一《Harness 工程：Codex 智慧遊戲開發入門》

- 書稿定位：xr-know-022，第 4、5、6 章正文程式碼塊掛本倉 `source=` 錨點
- 配套版本：`v0.1.1-20261120`（registry 凍結 tag，程式碼以此為準）

| 章 | 章題 | 對應原始檔 |
| :--- | :--- | :--- |
| 4 | 環境搭建 | `src/lib/scorebook.ts` |
| 5 | Harness 入門 | `src/lib/rng.ts` + `src/rules/registry.ts` + `src/ui/ProvenancePanel.tsx` |
| 6 | 第一個可驗證專案 | `src/lib/board.ts` + `src/lib/engine.ts` + `src/App.tsx` + `src/ui/BoardView.tsx` + `src/ui/Hud.tsx` + `src/ui/RuleSidebar.tsx` |

