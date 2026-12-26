from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "ReviewGuard AI"
    APP_ENV: str = "development"
    DEBUG: bool = True
    DATABASE_URL: str
    SECRET_KEY: str
    CORS_ORIGINS: str = "https://review-guard-ai-frontend.vercel.app"

    model_config = SettingsConfigDict(env_file=".env",extra="ignore")

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.APP_ENV.lower() == "production":
            if len(self.SECRET_KEY) < 32 or self.SECRET_KEY in {"change_me", "secret", "development"}:
                raise ValueError("Production SECRET_KEY must be a unique random value of at least 32 characters.")
            if self.DEBUG:
                raise ValueError("DEBUG must be false in production.")
        return self

    @property
    def cors_origins_list(self):
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()
