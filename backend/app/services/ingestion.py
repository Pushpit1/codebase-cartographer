"""Zero-trust universal ingestion: ZIP archives, Git URLs, and multi-format documents."""

from __future__ import annotations

import hashlib
import io
import re
import shutil
import subprocess
import uuid
import zipfile
from pathlib import Path
from urllib.parse import urlparse

from app.indexing.scanner import UnsafeRepositoryPath

INGEST_ROOT = Path(__file__).resolve().parents[2] / "data" / "workspaces"
MAX_ZIP_BYTES = 50 * 1024 * 1024  # 50 MB upload cap
MAX_UNCOMPRESSED_BYTES = 150 * 1024 * 1024  # 150 MB zip-bomb cap
MAX_ZIP_FILES = 5000


def workspace_upload_dir(workspace_id: str) -> Path:
    safe_ws = re.sub(r"[^a-zA-Z0-9_-]", "_", workspace_id)
    target = (INGEST_ROOT / safe_ws).resolve()
    target.mkdir(parents=True, exist_ok=True)
    return target


def extract_zip_safely(
    zip_bytes: bytes,
    workspace_id: str,
    project_name: str,
) -> tuple[Path, str, int]:
    """Extract an uploaded ZIP archive with strict ZIP-slip, symlink, and bomb guards."""
    if len(zip_bytes) > MAX_ZIP_BYTES:
        raise UnsafeRepositoryPath(f"ZIP exceeds {MAX_ZIP_BYTES // (1024 * 1024)} MB limit.")

    fingerprint = hashlib.sha256(zip_bytes).hexdigest()[:16]
    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", project_name or "uploaded-repo")[:48]
    dest_root = (workspace_upload_dir(workspace_id) / f"{safe_name}-{fingerprint}").resolve()

    if dest_root.exists():
        shutil.rmtree(dest_root, ignore_errors=True)
    dest_root.mkdir(parents=True, exist_ok=True)

    total_uncompressed = 0
    extracted_count = 0

    try:
        with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
            infos = zf.infolist()
            if len(infos) > MAX_ZIP_FILES:
                raise UnsafeRepositoryPath(f"ZIP contains too many entries (>{MAX_ZIP_FILES}).")

            for info in infos:
                # Reject symlinks (Unix mode 0o120000 in external_attr >> 16)
                mode = (info.external_attr >> 16) & 0o170000
                if mode == 0o120000:
                    raise UnsafeRepositoryPath(f"Symlink entry rejected in ZIP: {info.filename}")

                rel_name = info.filename.replace("\\", "/")
                if rel_name.startswith("/") or ".." in Path(rel_name).parts:
                    raise UnsafeRepositoryPath(
                        f"Path traversal entry rejected in ZIP: {info.filename}"
                    )

                total_uncompressed += info.file_size
                if total_uncompressed > MAX_UNCOMPRESSED_BYTES:
                    raise UnsafeRepositoryPath("Uncompressed ZIP size exceeds 150 MB limit.")

                target_path = (dest_root / rel_name).resolve()
                if dest_root not in target_path.parents and target_path != dest_root:
                    raise UnsafeRepositoryPath(f"ZIP-slip path escape rejected: {info.filename}")

                if info.is_dir():
                    target_path.mkdir(parents=True, exist_ok=True)
                    continue

                target_path.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(info, "r") as src, open(target_path, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                extracted_count += 1
    except zipfile.BadZipFile as exc:
        shutil.rmtree(dest_root, ignore_errors=True)
        raise UnsafeRepositoryPath("Invalid or corrupted ZIP archive.") from exc
    except Exception:
        shutil.rmtree(dest_root, ignore_errors=True)
        raise

    # Flatten single top-level wrapper folder (common in GitHub archive downloads)
    children = [p for p in dest_root.iterdir() if p.name != "__MACOSX"]
    if len(children) == 1 and children[0].is_dir():
        return children[0].resolve(), fingerprint, extracted_count
    return dest_root, fingerprint, extracted_count


def clone_git_url_safely(git_url: str, workspace_id: str) -> tuple[Path, str]:
    """Shallow-clone an HTTPS Git repository into an isolated workspace directory."""
    parsed = urlparse(git_url.strip())
    if parsed.scheme not in ("https", "http") or not parsed.netloc:
        raise UnsafeRepositoryPath("Only valid http(s):// Git URLs are permitted.")
    if parsed.netloc in ("localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254"):  # noqa: S104
        raise UnsafeRepositoryPath("Local/metadata network Git URLs are blocked.")

    repo_slug = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(parsed.path).stem or "git-repo")[:48]
    dest = (workspace_upload_dir(workspace_id) / f"{repo_slug}-{uuid.uuid4().hex[:8]}").resolve()
    git_bin = shutil.which("git") or "git"

    proc = subprocess.run(  # noqa: S603
        [git_bin, "clone", "--depth", "1", "--single-branch", git_url.strip(), str(dest)],
        capture_output=True,
        text=True,
        timeout=90,
        check=False,
    )
    if proc.returncode != 0:
        shutil.rmtree(dest, ignore_errors=True)
        msg = (proc.stderr or proc.stdout).strip()[:240]
        raise UnsafeRepositoryPath(f"Git clone failed: {msg}")

    return dest, repo_slug


def extract_document_text(filename: str, raw_bytes: bytes) -> tuple[str, str]:
    """Extract plain text from Markdown, SQL, JSON, YAML, CSV, DOCX XML, or basic PDF streams."""
    ext = Path(filename).suffix.lower()
    if ext in (".md", ".txt", ".sql", ".yaml", ".yml", ".json", ".csv", ".openapi", ".py", ".ts"):
        return ext.lstrip(".") or "text", raw_bytes.decode("utf-8", errors="replace")

    if ext == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zf:
                xml_bytes = zf.read("word/document.xml")
            text = re.sub(r"<[^>]+>", " ", xml_bytes.decode("utf-8", errors="ignore"))
            return "docx", re.sub(r"\s+", " ", text).strip()
        except Exception:
            return "docx", ""

    if ext == ".pptx":
        try:
            chunks: list[str] = []
            with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zf:
                for name in sorted(zf.namelist()):
                    if name.startswith("ppt/slides/slide") and name.endswith(".xml"):
                        xml_str = zf.read(name).decode("utf-8", errors="ignore")
                        chunks.append(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", xml_str)).strip())
            return "pptx", "\n\n".join(c for c in chunks if c)
        except Exception:
            return "pptx", ""

    if ext == ".pdf":
        # Lightweight literal-string extraction from uncompressed PDF text operators
        raw_str = raw_bytes.decode("latin-1", errors="ignore")
        tokens = re.findall(r"\(([^()]{2,200})\)\s*Tj", raw_str)
        if tokens:
            return "pdf", " ".join(tokens)
        return "pdf", "[Binary PDF stored; plain-text operators not found]"

    return ext.lstrip(".") or "binary", raw_bytes.decode("utf-8", errors="replace")[:50_000]
