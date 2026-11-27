import io
import stat
import zipfile

import pytest

from app.ingestion import _extract_zip


def _archive(entries):
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        for name, contents in entries:
            archive.writestr(name, contents)
    return output.getvalue()


def test_extract_zip_keeps_safe_files_and_ignores_dependencies(tmp_path):
    archive = _archive(
        [
            ("project/src/main.py", "print('safe')"),
            ("project/node_modules/pkg/index.js", "ignored"),
            ("project/README.md", "notes"),
        ]
    )

    root = _extract_zip(archive, tmp_path)

    assert root == tmp_path / "project"
    assert (root / "src" / "main.py").read_text(encoding="utf-8") == "print('safe')"
    assert not (root / "node_modules").exists()


@pytest.mark.parametrize("name", ["../outside.py", "/root.py", "C:/outside.py", r"..\\outside.py"])
def test_rejects_archive_path_traversal(tmp_path, name):
    archive = _archive([(name, "bad")])

    with pytest.raises(ValueError, match="unsafe path|traversal"):
        _extract_zip(archive, tmp_path)


def test_rejects_symlink_members(tmp_path):
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w") as archive:
        info = zipfile.ZipInfo("project/link.py")
        info.create_system = 3
        info.external_attr = (stat.S_IFLNK | 0o777) << 16
        archive.writestr(info, "target.py")

    with pytest.raises(ValueError, match="symbolic link"):
        _extract_zip(output.getvalue(), tmp_path)
