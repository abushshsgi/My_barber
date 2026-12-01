# Intelligence Phase 7 — reproducible backend batch (SQLite + isolated Redis DB 15)
$ErrorActionPreference = "Stop"
$env:MYSALOON_FORCE_SQLITE_TESTS = "1"
$env:REDIS_URL = if ($env:REDIS_URL) { $env:REDIS_URL } else { "redis://127.0.0.1:6379/15" }
Set-Location $PSScriptRoot\..
python manage.py test content_seo ai.test_morph_budget hair_advisor.tests ai.test_platform_core ai.test_tryon_queue ai.test_explore_catalog_audit -v 1
Write-Host "REDIS_URL=$($env:REDIS_URL)"