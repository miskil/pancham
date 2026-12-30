from pydantic_settings import BaseSettings
from pydantic import field_validator


class Settings(BaseSettings):
    database_url: str = "postgresql+asyncpg://localhost/pancham"
    jwt_secret: str = "changeme"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    admin_username: str = "admin"
    admin_password: str = "changeme"
    donor_token: str = ""
    storage_bucket: str = "pancham-media"
    storage_url: str = ""
    bhau_api_url: str = "https://bhau.railway.app"
    bhau_enabled: bool = False
    enable_reset_tables_endpoint: bool = False

    frontend_url: str = "https://pancham.up.railway.app"
    password_reset_token_expire_minutes: int = 30
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "no-reply@pancham.app"
    smtp_use_tls: bool = True

    # Proposal infographics (Claude). Button is shown only when enabled + key set.
    infographics_enabled: bool = False
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-5-5"
    infographics_effort: str = "medium"
    infographics_max_tokens: int = 32000
    # Comma-separated admin usernames allowed to generate; empty = all admins
    infographics_allowed_admins: str = ""
    # Optional prompt override: inline text, or path to a file containing the prompt
    infographics_prompt: str = ""
    infographics_prompt_file: str = ""

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        if isinstance(value, str):
            if value.startswith("postgres://"):
                return value.replace("postgres://", "postgresql+asyncpg://", 1)
            if value.startswith("postgresql://") and "+asyncpg" not in value:
                return value.replace("postgresql://", "postgresql+asyncpg://", 1)
        return value

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
