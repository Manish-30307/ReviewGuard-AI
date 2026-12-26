"""Measure live endpoint latency (smoke benchmark, not a load test)."""
import argparse
import json
import statistics
import time
import urllib.error
import urllib.request


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--iterations", type=int, default=20)
    parser.add_argument("--token", default="", help="Optional bearer token for protected endpoint checks.")
    args = parser.parse_args()
    base = args.base_url.rstrip("/")
    paths = ["/api/v1/health/live", "/api/v1/health/ready", "/openapi.json"]
    for path in paths:
        samples = []
        for _ in range(max(1, args.iterations)):
            request = urllib.request.Request(base + path)
            if args.token:
                request.add_header("Authorization", f"Bearer {args.token}")
            start = time.perf_counter()
            try:
                with urllib.request.urlopen(request, timeout=15) as response:
                    response.read(1024)
                    if response.status >= 400:
                        raise RuntimeError(f"HTTP {response.status}")
            except urllib.error.URLError as exc:
                raise SystemExit(f"Request failed for {path}: {exc}")
            samples.append((time.perf_counter() - start) * 1000)
        ordered = sorted(samples)
        p95 = ordered[min(len(ordered)-1, int(0.95 * len(ordered)))]
        print(json.dumps({"path": path, "iterations": len(samples), "median_ms": round(statistics.median(samples), 2), "p95_ms": round(p95, 2)}))


if __name__ == "__main__":
    main()
