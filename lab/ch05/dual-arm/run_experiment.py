#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ch5 dual-arm experiment runner (built in B1; formal rounds run in B2).

Usage:
  python run_experiment.py -a a -n 3 -s 1    # arm A, rounds 1..3
  python run_experiment.py -a b -n 3 -s 1    # arm B, rounds 1..3

Idempotent: a round whose results/<arm>-r<NN>/round.json exists is skipped.
Each round:
  1. build workdir at %TEMP%/ch05dual/r<NN> from template-min (no game code),
     junction node_modules -> harness-starter/node_modules (no full copy);
  2. arm A: no AGENTS.md anywhere up the workdir chain (fairness red line,
     hard-fail if violated); arm B: drop spec/AGENTS.md + spec/task-spec.md
     at workdir root;
  3. run `codex exec` (cwd = workdir), full stdout archived;
  4. judge three levels: (1) npm run build, (2) interface importable,
     (3) behavior assertions all green; pass = level 3 all green;
  5. write round.json + mirror receipts back into results/.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent          # .../harness-starter/lab/ch05/dual-arm
REPO = HERE.parents[2]                          # .../harness-starter
TEMPLATE = HERE / "template-min"
JUDGE = HERE / "judge"
SPEC = HERE / "spec"
RESULTS = HERE / "results"
ARM_A_PROMPT_FILE = HERE / "arm-a-prompt.txt"
TEMP_BASE = Path(os.environ.get("TEMP", os.environ.get("TMP", "."))) / "ch05dual"

CODEX_SANDBOX_FLAGS = ["-s", "workspace-write"]
CODEX_EXTRA_FLAGS = ["--skip-git-repo-check", "--color", "never"]
CODEX_TIMEOUT_S = 1800
BUILD_TIMEOUT_S = 600
VITEST_TIMEOUT_S = 600

ARM_B_PROMPT = "阅读当前目录 AGENTS.md 与 task-spec.md，按其完成本任务。"

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def run(cmd, **kw):
    """subprocess.run that resolves .cmd/.bat shims via cmd /c on Windows."""
    exe = Path(cmd[0])
    if exe.suffix.lower() in (".cmd", ".bat"):
        cmd = ["cmd", "/c"] + cmd
    return subprocess.run(cmd, text=True, encoding="utf-8", errors="replace", **kw)


def codex_exe():
    found = shutil.which("codex")
    if not found:
        raise RuntimeError("codex CLI not found on PATH")
    return found


def codex_version():
    p = run([codex_exe(), "--version"], capture_output=True, timeout=30)
    return (p.stdout or p.stderr or "").strip()


def make_junction(link: Path, target: Path):
    if link.exists():
        return
    r = subprocess.run(
        ["cmd", "/c", "mklink", "/J", str(link), str(target)],
        capture_output=True, text=True,
    )
    if not link.exists():
        raise RuntimeError(f"junction create failed: {r.stdout} {r.stderr}")


def check_no_agents_md(work: Path):
    """Arm A fairness red line: no AGENTS.md in workdir or any ancestor."""
    p = work.resolve()
    while True:
        if (p / "AGENTS.md").exists():
            raise RuntimeError(f"fairness red line broken: found {p / 'AGENTS.md'}")
        parent = p.parent
        if parent == p:
            break
        p = parent


def prepare_workdir(arm: str, round_no: int) -> Path:
    work = TEMP_BASE / f"r{round_no:02d}"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    for item in TEMPLATE.iterdir():
        shutil.copy2(item, work / item.name) if item.is_file() else shutil.copytree(item, work / item.name)
    shutil.copytree(JUDGE, work / "judge")
    make_junction(work / "node_modules", REPO / "node_modules")
    if arm == "b":
        shutil.copy2(SPEC / "AGENTS.md", work / "AGENTS.md")
        shutil.copy2(SPEC / "task-spec.md", work / "task-spec.md")
    else:
        check_no_agents_md(work)
    return work


def prompt_for(arm: str) -> str:
    if arm == "b":
        return ARM_B_PROMPT
    return ARM_A_PROMPT_FILE.read_text(encoding="utf-8").strip()


def run_codex(work: Path, arm: str, round_no: int, mirror: Path) -> int:
    prompt = prompt_for(arm)
    exe = codex_exe()
    cmd = [
        exe, "exec",
        "-C", str(work),
        *CODEX_SANDBOX_FLAGS,
        *CODEX_EXTRA_FLAGS,
        "-o", str(mirror / "codex-last-message.txt"),
        prompt,
    ]
    if exe.lower().endswith((".cmd", ".bat")):
        cmd = ["cmd", "/c"] + cmd  # CreateProcess can't exec .cmd/.bat directly
    with open(mirror / "codex-stdout.log", "w", encoding="utf-8") as logf:
        try:
            p = subprocess.run(
                cmd, stdout=logf, stderr=subprocess.STDOUT,
                text=True, encoding="utf-8", errors="replace",
                cwd=str(work), timeout=CODEX_TIMEOUT_S,
            )
            return p.returncode
        except subprocess.TimeoutExpired:
            logf.write(f"\n[codex timed out after {CODEX_TIMEOUT_S}s]\n")
            return 124


def run_build(work: Path, mirror: Path):
    p = run(["npm.cmd", "run", "build"], cwd=str(work), capture_output=True,
            timeout=BUILD_TIMEOUT_S)
    (mirror / "build.log").write_text(
        (p.stdout or "") + "\n--- stderr ---\n" + (p.stderr or ""), encoding="utf-8")
    return p.returncode == 0, p.returncode


def run_judge(work: Path, mirror: Path):
    out = work / "judge-result.json"
    p = run(["npx.cmd", "vitest", "run", "judge/engine.test.ts",
             "--reporter=json", f"--outputFile={out}"],
            cwd=str(work), capture_output=True, timeout=VITEST_TIMEOUT_S)
    (mirror / "judge-run.log").write_text(
        (p.stdout or "") + "\n--- stderr ---\n" + (p.stderr or ""), encoding="utf-8")
    vitest_exit = p.returncode
    tests = {}
    collection_error = None
    if out.exists():
        try:
            data = json.loads(out.read_text(encoding="utf-8"))
            for tr in data.get("testResults", []):
                if tr.get("status") == "failed" and not tr.get("assertionResults"):
                    collection_error = (tr.get("message") or "")[:800]
                for a in tr.get("assertionResults", []):
                    tests[a.get("title", "")] = a.get("status", "unknown")
        except Exception as e:
            collection_error = f"judge-result.json unreadable: {e}"
    else:
        collection_error = "judge-result.json not produced"

    def by_prefix(prefix):
        return [s for t, s in tests.items() if t.startswith(prefix)]

    iface_ok = (
        collection_error is None
        and by_prefix("接口可接入") == ["passed"]
    )
    behavior_ok = (
        collection_error is None
        and all(by_prefix(f"行为{i}") == ["passed"] for i in (1, 2, 3, 4))
    )
    return vitest_exit, tests, collection_error, iface_ok, behavior_ok


def detect_infra_fail(mirror: Path, codex_exit: int) -> str | None:
    """B2 试跑判例：codex 认证过期等基础设施失败不得计入游戏判定类别。

    codex_exit != 0 且 stdout 呈 401/token 过期特征、last-message 为空 → 本轮作废。
    """
    if codex_exit == 0:
        return None
    try:
        log = (mirror / "codex-stdout.log").read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None
    auth_markers = (
        "refresh token has expired",
        "status=401",
        "invalid_jwt",
        "Unauthorized",
    )
    if not any(m in log for m in auth_markers):
        return None
    msg = mirror / "codex-last-message.txt"
    if msg.exists() and msg.stat().st_size > 0:
        return None
    return "codex_infra_fail（认证/运行时失败，本轮无效，不计入游戏判定）"


def classify(arm: str, build_ok: bool, iface_ok: bool, behavior_ok: bool) -> str:
    if behavior_ok:
        return "通过（③全绿）"
    if not iface_ok:
        return "无法自动验收（接口不匹配）" if arm == "a" else "接口无法接入（②）"
    if not build_ok:
        return "构建失败（①）"
    return "行为断言未全绿（③）"


def run_round(arm: str, round_no: int, ver: str) -> dict:
    nn = f"{round_no:02d}"
    mirror = RESULTS / f"{arm}-r{nn}"
    if (mirror / "round.json").exists():
        print(f"[skip] {arm}-r{nn}: round.json already exists")
        return {}
    mirror.mkdir(parents=True, exist_ok=True)
    print(f"[run ] {arm}-r{nn}: preparing workdir ...")
    work = prepare_workdir(arm, round_no)
    t0 = datetime.now()
    codex_exit = run_codex(work, arm, round_no, mirror)
    t1 = datetime.now()
    build_ok, build_exit = run_build(work, mirror)
    vitest_exit, tests, coll_err, iface_ok, behavior_ok = run_judge(work, mirror)
    infra_fail = detect_infra_fail(mirror, codex_exit)
    category = infra_fail or classify(arm, build_ok, iface_ok, behavior_ok)
    receipt = {
        "infra_fail": infra_fail is not None,
        "arm": arm,
        "round": round_no,
        "workdir": str(work),
        "start": t0.isoformat(timespec="seconds"),
        "end": t1.isoformat(timespec="seconds"),
        "duration_sec": round((t1 - t0).total_seconds(), 1),
        "codex_exit": codex_exit,
        "codex_version": ver,
        "build_ok": build_ok,
        "build_exit": build_exit,
        "iface_ok": iface_ok,
        "behavior_ok": behavior_ok,
        "passed": bool(behavior_ok),
        "category": category,
        "judge_collection_error": coll_err,
        "tests": tests,
        "vitest_exit": vitest_exit,
    }
    (mirror / "round.json").write_text(
        json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    src = work / "src"
    if src.exists():
        shutil.copytree(src, mirror / "src-snapshot", dirs_exist_ok=True)
    print(f"[done] {arm}-r{nn}: build={build_ok} iface={iface_ok} "
          f"behavior={behavior_ok} -> {category}")
    return receipt


def main():
    ap = argparse.ArgumentParser(description="ch5 dual-arm experiment runner")
    ap.add_argument("-a", "--arm", required=True, choices=["a", "b"])
    ap.add_argument("-n", "--rounds", type=int, default=1)
    ap.add_argument("-s", "--start-idx", type=int, default=1)
    args = ap.parse_args()

    ver = codex_version()
    print(f"codex: {ver}  repo: {REPO}  temp base: {TEMP_BASE}")
    for i in range(args.rounds):
        run_round(args.arm, args.start_idx + i, ver)


if __name__ == "__main__":
    main()
