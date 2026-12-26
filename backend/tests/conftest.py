import os
os.environ.setdefault("APP_NAME", "ReviewGuard Test")
os.environ.setdefault("DEBUG", "true")
os.environ.setdefault("SECRET_KEY", "test-only-secret-key-that-is-at-least-32-characters")
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test:test@localhost:5432/test")
