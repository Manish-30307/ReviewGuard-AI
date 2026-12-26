from app.services.comparison_service import _percentage


def test_percentage_handles_zero_total():
    assert _percentage(0, 0) == 0.0


def test_percentage_rounds_to_two_decimal_places():
    assert _percentage(1, 3) == 33.33


def test_percentage_is_correct_for_full_coverage():
    assert _percentage(7, 7) == 100.0
