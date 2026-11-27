import io
import shutil
import stat
import zipfile
from pathlib import Path, PurePosixPath

from fastapi import HTTPException, UploadFile

from app.config import DATA_DIR, MAX_FILES, MAX_UPLOAD_BYTES

ALLOWED_ARCHIVE_SUFFIXES = {
    ".py",
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".mjs",
    ".cjs",
    ".json",
    ".toml",
    ".yaml",
    ".yml",
    ".md",
    ".txt",
    ".go",
    ".rs",
    ".java",
    ".c",
    ".h",
    ".cpp",
    ".hpp",
    ".cs",
    ".php",
    ".rb",
    ".sql",
    ".sh",
    ".html",
    ".css",
    ".scss",
    ".xml",
    ".ini",
    ".cfg",
    ".env.example",
}
ALLOWED_ARCHIVE_NAMES = {
    ".env.example",
    ".gitignore",
    ".dockerignore",
    "dockerfile",
    "makefile",
    "requirements.txt",
    "go.mod",
    "cargo.toml",
}
IGNORED_PARTS = {
    ".git",
    ".hg",
    ".svn",
    "node_modules",
    "vendor",
    "dist",
    "build",
    ".next",
    ".venv",
    "venv",
    "__pycache__",
    "coverage",
    ".pytest_cache",
}


async def extract_upload(upload: UploadFile, repository_id: str) -> tuple[Path, str]:
    filename = Path(upload.filename or "repository.zip").name
    if not filename.lower().endswith(".zip"):
        raise HTTPException(400, "Upload a .zip archive.")
    content = await upload.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Archive exceeds the configured upload limit.")
    destination = DATA_DIR / "repositories" / repository_id
    destination.mkdir(parents=True, exist_ok=False)
    try:
        root = _extract_zip(content, destination)
    except (OSError, ValueError, zipfile.BadZipFile) as exc:
        shutil.rmtree(destination, ignore_errors=True)
        raise HTTPException(400, str(exc)) from exc
    return root, str(root.name)


def _extract_zip(content: bytes, destination: Path) -> Path:
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        members = [item for item in archive.infolist() if not item.is_dir()]
        if not members:
            raise ValueError("The archive contains no files.")
        if len(members) > MAX_FILES:
            raise ValueError(f"Archive contains more than {MAX_FILES} files.")
        total_size = sum(item.file_size for item in members)
        if total_size > 200 * 1024 * 1024:
            raise ValueError("Uncompressed archive exceeds 200 MiB.")
        extracted = 0
        top_levels: set[str] = set()
        for item in members:
            raw_name = item.filename
            if "\\" in raw_name:
                raise ValueError("Archive contains an unsafe path.")
            relative = PurePosixPath(raw_name)
            if relative.is_absolute() or any(part in {"", ".", ".."} for part in relative.parts):
                raise ValueError("Archive contains a path traversal entry.")
            if ":" in relative.parts[0]:
                raise ValueError("Archive contains an unsafe path.")
            mode = item.external_attr >> 16
            if stat.S_ISLNK(mode):
                raise ValueError("Archive contains a symbolic link.")
            if item.file_size and item.file_size > max(item.compress_size, 1) * 200:
                raise ValueError("Archive contains an excessive compression ratio.")
            if any(part.lower() in IGNORED_PARTS for part in relative.parts):
                continue
            if (
                Path(relative.name).suffix.lower() not in ALLOWED_ARCHIVE_SUFFIXES
                and relative.name.lower() not in ALLOWED_ARCHIVE_NAMES
            ):
                continue
            target = destination.joinpath(*relative.parts).resolve()
            if destination.resolve() not in target.parents:
                raise ValueError("Archive contains a path traversal entry.")
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(item) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output, length=64 * 1024)
            extracted += 1
            top_levels.add(relative.parts[0])
        if extracted == 0:
            raise ValueError("The archive contains no supported source or documentation files.")
        if len(top_levels) == 1:
            candidate = destination / next(iter(top_levels))
            if candidate.is_dir():
                return candidate
    return destination
