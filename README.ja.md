# harness-starter

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 日本語

書籍『Harnessエンジニアリング：Codex AIゲーム開発入門』（xr-know-022）の連動リポジトリ——読者が最初に触れる Harness の実験場です。

| 項目 | 値 |
|---|---|
| バインド章 | ch4 環境構築 / ch5 Harness 入門 / ch6 最初の検証可能プロジェクト |
| 技術スタック | TypeScript + React 19 + Tailwind 4 + Vite。ch4 側は Shell/Node スクリプト |
| テスト | vitest（Keyなし・ネットワークなしで全グリーン） |
| ステータス | 骨格（2026-11-18 に作庫。ゲームロジックは書籍の章に合わせて段階的に投入） |

## クイックスタート

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # ローカルでページを起動
npm run build    # tsc strict + vite ビルドゲート
npm test         # vitest アサーションゲート
node scripts/doctor.mjs   # ツールチェーン診断：Node / Python / Godot
```

## ディレクトリ早見

- `scripts/` —— ch4 ツールチェーンスクリプト（診断／バックアップ／プロジェクト切替）
- `lab/` —— ch5 両アーム比較実験の受け皿（ch5 の章とともに整備）
- `src/` —— ch6 検証可能プロジェクト（スネークゲーム発展ページの骨格は構築済み。ロジックは章に合わせて投入）

工程規律は [CLAUDE.md](CLAUDE.md) を参照。

## 関連書籍と章マッピング

> 同一ケースリポジトリが今後ほかの書籍に接続する際は、この節の下に書籍小節を追加します。

### 書籍1『Harnessエンジニアリング：Codex AIゲーム開発入門』

- 書稿ポジション：xr-know-022。第4・5・6章の本文コードブロックに本リポジトリの `source=` アンカーを付与
- 連動バージョン：`v0.1.1-20261120`（registry凍結タグ。コードはこれを正とする）

| 章 | 章題 | 対応ソースファイル |
| :--- | :--- | :--- |
| 4 | 環境構築 | `src/lib/scorebook.ts` |
| 5 | Harness 入門 | `src/lib/rng.ts` + `src/rules/registry.ts` + `src/ui/ProvenancePanel.tsx` |
| 6 | 最初の検証可能プロジェクト | `src/lib/board.ts` + `src/lib/engine.ts` + `src/App.tsx` + `src/ui/BoardView.tsx` + `src/ui/Hud.tsx` + `src/ui/RuleSidebar.tsx` |
