"""Held-out real product image evaluation — framework only until approved images exist."""

from __future__ import annotations

import json
from pathlib import Path



def default_real_manifest_path() -> Path:
    return Path(__file__).resolve().parent / "fixtures" / "offline_manifest_real_images.json"


def load_real_image_manifest(path: Path | str | None = None) -> dict:
    manifest_path = Path(path) if path else default_real_manifest_path()
    if not manifest_path.is_file():
        return {
            "ok": False,
            "blocker": "real_image_manifest_missing",
            "path": str(manifest_path),
            "samples": [],
        }
    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    meta = raw.get("_meta") if isinstance(raw, dict) else {}
    samples = raw.get("samples") if isinstance(raw, dict) else raw
    if not isinstance(samples, list):
        raise ValueError("Real-image manifest must contain a samples array")
    from hair_advisor.evaluation.dataset_loader import _parse_manifest_rows

    parsed = _parse_manifest_rows(samples) if samples else []
    stats = {
        "total": len(parsed),
        "real_image_files_present": sum(
            1 for s in parsed if s.evaluation_mode == "image_file" and s.image_path and Path(s.image_path).is_file()
        ),
        "image_file_samples_without_file": 0,
        "ocr_fixture": sum(1 for s in parsed if s.evaluation_mode == "ocr_fixture"),
        "barcode_string": sum(1 for s in parsed if s.evaluation_mode == "barcode_string"),
    }
    stats["image_file_samples_without_file"] = max(
        0, stats["total"] - stats["real_image_files_present"] - stats["ocr_fixture"] - stats["barcode_string"]
    )
    approved = bool(meta.get("approved_for_evaluation"))
    files_present = stats.get("real_image_files_present", 0)
    blocker = None
    if not approved:
        blocker = meta.get("blocker") or "owner_has_not_approved_real_images"
    elif files_present == 0:
        blocker = "no_approved_real_image_files_on_disk"
    return {
        "ok": blocker is None,
        "blocker": blocker,
        "meta": meta,
        "stats": stats,
        "sample_count": len(samples),
        "dataset_kind": "real_image_held_out",
        "synthetic_labeled": False,
    }