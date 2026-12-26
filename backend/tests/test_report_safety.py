from app.routers.reports import _csv_safe


def test_csv_export_neutralizes_formula_prefixes():
    assert _csv_safe("=HYPERLINK('x')").startswith("'=")
    assert _csv_safe("  @SUM(A1:A2)").startswith("'  @")


def test_csv_export_keeps_normal_text():
    assert _csv_safe("Excellent battery life") == "Excellent battery life"
    assert _csv_safe(5) == 5
