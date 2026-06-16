from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # LLM — set LLM_PROVIDER=anthropic in your .env
    anthropic_api_key:  str = ""
    openai_api_key:     str = ""
    google_api_key:     str = ""
    llm_provider:       str = "anthropic"
    llm_model:          str = "claude-sonnet-4-6"

    # App
    database_url:       str = "sqlite+aiosqlite:///./resumeiq.db"
    upload_dir:         str = "uploads"
    max_file_size_mb:   int = 10

    class Config:
        env_file = ".env"
        extra = "ignore"
        # pydantic-settings reads env vars case-insensitively by default


@lru_cache()
def get_settings() -> Settings:
    return Settings()