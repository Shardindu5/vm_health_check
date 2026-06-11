from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "VM Health Check API"
    API_PREFIX: str = "/api/v1"
    USE_MOCK_AZURE: bool = True
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    AZURE_SUBSCRIPTION_ID: str = ""

    @property
    def allowed_origins_list(self) -> List[str]:
        return [x.strip() for x in self.ALLOWED_ORIGINS.split(",") if x.strip()]


settings = Settings()
