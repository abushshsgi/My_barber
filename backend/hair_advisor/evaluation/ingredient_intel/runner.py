"""Run ingredient intelligence evaluation against dataset.json — reports measured counts only."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from hair_advisor.services.ingredient_engine import normalize_ingredient_list
from hair_advisor.services.ingredient_resolution import resolve_ingredient_list

DATASET_PATH = Path(__file__).resolve().parent / "dataset.json"


def load_dataset() -> dict[str, Any]:
    with DATASET_PATH.open(encoding="utf-8") as fh:
        return json.load(fh)


def run_evaluation() -> dict[str, Any]:
    data = load_dataset()
    case_results: list[dict[str, Any]] = []
    passed = 0
    for case in data.get("cases") or []:
        raw = case.get("raw") or ""
        tokens = normalize_ingredient_list(raw)
        resolution = resolve_ingredient_list(tokens)
        ok = True
        reasons: list[str] = []

        if "expect_token_count" in case:
            if len(tokens) != int(case["expect_token_count"]):
                ok = False
                reasons.append("token_count_mismatch")
        if "expect_known_min" in case:
            if resolution.get("known_count", 0) < int(case["expect_known_min"]):
                ok = False
                reasons.append("known_count_below_min")
        if "expect_unknown_contains" in case:
            needle = str(case["expect_unknown_contains"])
            if needle not in (resolution.get("unknown") or []):
                ok = False
                reasons.append("missing_unknown_token")

        if ok:
            passed += 1
        case_results.append(
            {
                "id": case.get("id"),
                "kind": case.get("kind"),
                "token_count": len(tokens),
                "known_count": resolution.get("known_count"),
                "unknown_count": resolution.get("unknown_count"),
                "unknown": resolution.get("unknown"),
                "passed": ok,
                "reasons": reasons,
            }
        )

    total = len(case_results)
    return {
        "dataset_version": data.get("version"),
        "cases_total": total,
        "cases_passed": passed,
        "cases_failed": total - passed,
        "case_results": case_results,
    }