from app.security import create_access_token, decode_access_token


def test_access_token_round_trip():
    token = create_access_token("42", "business")
    payload = decode_access_token(token)
    assert payload["sub"] == "42"
    assert payload["role"] == "business"
    assert payload["type"] == "access"
    assert "exp" in payload
