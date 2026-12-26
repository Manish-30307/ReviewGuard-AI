"""Live API end-to-end test for business registration, product comparison and exports.

Run only against a disposable/test environment. It creates a business account,
organization and two products. It does not create reviews or trigger model downloads.
"""
import os
import uuid
import httpx

BASE = os.getenv("REVIEWGUARD_BASE_URL", "http://localhost:8000").rstrip("/")
PASSWORD = os.getenv("REVIEWGUARD_E2E_PASSWORD", "E2eTestPassword123")
EMAIL = os.getenv("REVIEWGUARD_E2E_EMAIL", f"phase9-e2e-{uuid.uuid4().hex[:10]}@reviewguard.ai")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def main():
    with httpx.Client(base_url=BASE, timeout=httpx.Timeout(120.0, connect=10.0)) as client:
        registration = client.post("/api/v1/auth/register", json={
            "full_name": "Phase 9 E2E", "email": EMAIL, "password": PASSWORD,
            "role": "business", "organization_name": "Phase 9 E2E Workspace",
        })
        require(registration.status_code == 201, f"Registration failed: {registration.status_code} {registration.text}")
        auth = registration.json()
        token = auth["access_token"]
        require(bool(token), "Registration returned no access token.")
        client.headers["Authorization"] = f"Bearer {token}"
        require(client.get("/api/v1/auth/me").status_code == 200, "Authenticated profile check failed.")
        organization_id = auth["organizations"][0]["id"]
        product_ids = []
        for name in ("E2E Product Alpha", "E2E Product Beta"):
            response = client.post("/api/v1/products", json={"organization_id": organization_id, "name": name, "category": "Test"})
            require(response.status_code == 201, f"Product creation failed: {response.status_code} {response.text}")
            product_ids.append(response.json()["id"])
        comparison = client.get("/api/v1/products/compare", params=[("product_ids", product_ids[0]), ("product_ids", product_ids[1]), ("organization_id", organization_id)])
        require(comparison.status_code == 200, f"Product comparison failed: {comparison.status_code} {comparison.text}")
        require(comparison.json().get("comparison_count") == 2, "Comparison did not return both products.")
        for export_format, expected_type in (("csv", "text/csv"), ("json", "application/json"), ("pdf", "application/pdf")):
            response = client.get(f"/api/v1/reports/products/{product_ids[0]}", params={"organization_id": organization_id, "format": export_format})
            require(response.status_code == 200, f"{export_format.upper()} export failed: {response.status_code} {response.text[:300]}")
            require(expected_type in response.headers.get("content-type", ""), f"Unexpected {export_format} content type.")
            require(len(response.content) > 20, f"{export_format.upper()} export is empty.")
        print("PASS: registration -> authenticated profile -> product creation -> comparison -> CSV/JSON/PDF exports")
        print(f"Test account created: {EMAIL}")
        print("Remove this test account/workspace from the test database after verification if desired.")


if __name__ == "__main__":
    main()
