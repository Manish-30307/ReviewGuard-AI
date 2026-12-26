"""Authenticated-independent deployment smoke checks for Phase 9 endpoints."""
import os
import sys
import urllib.error
import urllib.request

BASE_URL = os.getenv("REVIEWGUARD_BASE_URL", "http://localhost:8000").rstrip("/")
PATHS = ["/api/v1/health/live", "/api/v1/health/ready", "/openapi.json"]

for path in PATHS:
    url = BASE_URL + path
    try:
        with urllib.request.urlopen(url, timeout=8) as response:
            print(f"PASS {path}: HTTP {response.status}")
    except (urllib.error.URLError, TimeoutError) as exc:
        print(f"FAIL {path}: {exc}")
        sys.exit(1)
print("Smoke checks passed.")
