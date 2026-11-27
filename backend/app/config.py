import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")

_data_dir = Path(os.getenv("CARTOGRAPHER_DATA_DIR", "data")).expanduser()
DATA_DIR = (_data_dir if _data_dir.is_absolute() else PROJECT_ROOT / _data_dir).resolve()
_database_path = Path(os.getenv("CARTOGRAPHER_DATABASE_PATH", "cartographer.sqlite3")).expanduser()
DATABASE_PATH = (
    _database_path if _database_path.is_absolute() else DATA_DIR / _database_path
).resolve()
APP_ENV = os.getenv("APP_ENV", "development").lower()


def allowed_repository_roots() -> tuple[Path, ...]:
    configured = os.getenv("ALLOWED_REPO_ROOTS", "").strip()
    if configured:
        return tuple(
            Path(value.strip()).expanduser().resolve()
            for value in configured.split(os.pathsep)
            if value.strip()
        )
    if APP_ENV == "development":
        return (PROJECT_ROOT,)
    return ()


def cors_origins() -> list[str]:
    configured = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000")
    return [origin.strip() for origin in configured.split(",") if origin.strip()]


MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(50 * 1024 * 1024)))
MAX_FILES = int(os.getenv("SCAN_MAX_FILES", "10000"))
MAX_FILE_BYTES = int(os.getenv("SCAN_MAX_FILE_BYTES", str(2 * 1024 * 1024)))
MAX_TOTAL_SCAN_BYTES = int(os.getenv("SCAN_MAX_TOTAL_BYTES", str(500 * 1024 * 1024)))
MAX_CONCURRENT_SCAN_JOBS = int(os.getenv("MAX_CONCURRENT_SCAN_JOBS", "2"))
API_TOKEN = os.getenv("API_TOKEN", "")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "")
OLLAMA_ALLOW_REMOTE = os.getenv("OLLAMA_ALLOW_REMOTE", "false").lower() == "true"
