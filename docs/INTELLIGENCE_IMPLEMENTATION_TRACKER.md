# Intelligence Improvement Program — implementation tracker

| Task ID | Module | Priority | Status | Changed files | Test results | Acceptance criteria | Limitations | Commit SHA |
|--------|--------|----------|--------|---------------|--------------|---------------------|-------------|------------|
| P1-001 | Morf AI budget | P0 | DONE | `backend/ai/morph_ops.py`, `backend/ai/test_morph_budget.py` | 2/2 OK (SQLite) | `budget_enforce` blocks new generations when daily cap reached; admin `build_budget_status.blocked` matches | Per-user limits unchanged | — |
| P1-002 | Content AI mock/fixture | P0 | DONE | `mock_policy.py`, `provider.py`, `test_mock_policy.py`, admin UI | 7/7 OK in P1 batch | `CONTENT_AI_MOCK_ONLY` gates prod; fixture only CI/DEBUG; `is_synthetic` exposed | Owner must set env to enable live Gemini | — |
| P1-003 | Scheduled publish safety | P0 | DONE | `article_service.py`, `publish_scheduled_content.py`, `0011` migration, `test_scheduler.py` | 7/7 scheduler OK | Draft cannot schedule; publish requires `approved_at` | Existing rows need re-approve before schedule | — |
| P1-004 | Hair Advisor eval dataset | P1 | DONE | `offline_manifest_catalog_gate.json`, `dataset_loader.py`, `report.py`, tests | gates PASS (n=30 catalog-present) | ≥30 catalog-present samples; gates enforced in tests; synthetic vs real labeled in report | Still synthetic fixtures, not camera photos | — |

_Update `Commit SHA` after owner-requested commit. Phase 2 not started until P1 tests green._