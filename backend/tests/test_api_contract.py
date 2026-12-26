from app.main import app


def test_phase9_routes_are_registered():
    # OpenAPI includes routes registered through FastAPI's included routers.
    paths = app.openapi()["paths"]

    assert "/api/v1/products/compare" in paths
    assert "/api/v1/products/{product_id}" in paths
    assert "/api/v1/reports/products/{product_id}" in paths
    assert "/api/v1/health/live" in paths
    assert "/api/v1/health/ready" in paths

    # Ensure the static comparison endpoint is registered before
    # the dynamic product-detail endpoint.
    ordered_paths = list(paths.keys())

    assert (
        ordered_paths.index("/api/v1/products/compare")
        < ordered_paths.index("/api/v1/products/{product_id}")
    )