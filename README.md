# harness-starter

English | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

Companion repo for the book *Harness Engineering: Getting Started with Codex AI Game Development* (xr-know-022) — the reader's first Harness playground.

| Field | Value |
|---|---|
| Bound chapters | ch4 Environment Setup / ch5 Harness Basics / ch6 The First Verifiable Project |
| Tech stack | TypeScript + React 19 + Tailwind 4 + Vite; Shell/Node scripts on the ch4 side |
| Testing | vitest (all green with no API key and no network) |
| Status | Skeleton (repo created 2026-11-18; game logic lands in batches alongside the book chapters) |

## Quick Start

```bash
npm install --registry=https://registry.npmmirror.com
npm run dev      # serve the page locally
npm run build    # tsc strict + vite build gate
npm test         # vitest assertion gate
node scripts/doctor.mjs   # toolchain health check: Node / Python / Godot
```

## Directory at a Glance

- `scripts/` — ch4 toolchain scripts (health check / backup / project switching)
- `lab/` — vehicle for the ch5 two-arm comparison experiment (lands with ch5)
- `src/` — the ch6 verifiable project (skeleton of the advanced Snake page is in place; logic lands chapter by chapter)

Engineering discipline is documented in [CLAUDE.md](CLAUDE.md).

## Companion Books and Chapter Mapping

> When this case repo later binds to other books, add a book subsection under this section.

### Book 1: *Harness Engineering: Getting Started with Codex AI Game Development*

- Book positioning: xr-know-022; code blocks in chapters 4, 5 and 6 carry `source=` anchors into this repo
- Companion version: `v0.1.1-20261120` (registry-frozen tag; the code at that tag is authoritative)

| Chapter | Chapter Title | Corresponding Source Files |
| :--- | :--- | :--- |
| 4 | Environment Setup | `src/lib/scorebook.ts` |
| 5 | Harness Basics | `src/lib/rng.ts` + `src/rules/registry.ts` + `src/ui/ProvenancePanel.tsx` |
| 6 | The First Verifiable Project | `src/lib/board.ts` + `src/lib/engine.ts` + `src/App.tsx` + `src/ui/BoardView.tsx` + `src/ui/Hud.tsx` + `src/ui/RuleSidebar.tsx` |
