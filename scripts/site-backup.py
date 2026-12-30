"""Collect and verify site data. See docs/backup.md for maintenance and restore steps."""
import argparse
import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
import tempfile
import uuid
from contextlib import closing
from pathlib import Path

MEDIA = ("public/uploads", "storage/uploads")
DATABASE = {"sqlite": "prisma/dev.db", "compose": "database.dump"}
MANIFEST = "backup-manifest.json"


def record(root, operation, data):
    folder = root / "storage/maintenance"
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"{operation}.json"
    temporary = folder / f"{operation}-{uuid.uuid4().hex}.tmp"
    temporary.write_text(json.dumps({"at": datetime.now(timezone.utc).isoformat(), **data}), encoding="utf-8")
    temporary.replace(target)


def rehearse(backup):
    manifest = verified(backup)
    if manifest["type"] != "sqlite":
        raise ValueError("Use scripts/rehearse-compose.py for PostgreSQL backups")
    with tempfile.TemporaryDirectory(prefix="site-restore-", dir=backup.parent) as folder:
        target = Path(folder) / "restored"
        shutil.copytree(backup, target)
        verified(target)
        database = target / DATABASE["sqlite"]
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
            if db.execute("PRAGMA foreign_key_check").fetchall():
                raise ValueError("Restored database contains broken references")
            tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]
            counts = {name: db.execute('SELECT COUNT(*) FROM "' + name.replace('"', '""') + '"').fetchone()[0] for name in tables}
    return {"files": len(manifest["files"]), "tables": counts, "backup": backup.name}


def file_map(directory):
    result = {}
    for path in sorted(directory.rglob("*")):
        name = path.relative_to(directory).as_posix()
        if path.is_symlink():
            raise ValueError(f"Unsupported symlink: {name}")
        if name != MANIFEST and path.is_file():
            digest = hashlib.sha256()
            with path.open("rb") as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(chunk)
            result[name] = digest.hexdigest()
    return result


def verified(directory):
    manifest = json.loads((directory / MANIFEST).read_text(encoding="utf-8"))
    database = DATABASE[manifest["type"]]
    if (manifest["version"] != 1 or not (directory / database).is_file()
            or not all((directory / name).is_dir() for name in MEDIA)
            or file_map(directory) != manifest["files"]):
        raise ValueError("Incomplete backup or checksum mismatch")
    if manifest["type"] == "sqlite":
        with closing(sqlite3.connect((directory / database).as_uri() + "?mode=ro", uri=True)) as db:
            if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("SQLite integrity check failed")
    return manifest


def copy_sqlite(args, target):
    root = args.root.resolve()
    source = args.database.resolve() if args.database else root / DATABASE["sqlite"]
    for name in MEDIA:
        media = root / name
        if target.is_relative_to(media):
            raise ValueError("Backup destination is inside an upload tree")
        if media.exists():
            shutil.copytree(media, target / name, symlinks=True)
        else:
            (target / name).mkdir(parents=True)
    database = target / DATABASE["sqlite"]
    database.parent.mkdir()
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as src:
        with closing(sqlite3.connect(database)) as dst:
            src.backup(dst)


def copy_compose(target):
    app = subprocess.check_output(["docker", "compose", "ps", "-aq", "app"], text=True).strip()
    if not app or len(app.splitlines()) != 1:
        raise ValueError("Expected exactly one existing Compose app container")
    status = subprocess.check_output(["docker", "inspect", "-f", "{{.State.Status}}", app], text=True)
    if status.strip() != "exited":
        raise ValueError("Stop the app with docker compose stop app before backup")
    for name in MEDIA:
        folder = target / name
        folder.mkdir(parents=True)
        subprocess.run(["docker", "cp", f"{app}:/app/{name}/.", str(folder)], check=True)
    with (target / DATABASE["compose"]).open("wb") as dump:
        subprocess.run(["docker", "compose", "exec", "-T", "db", "pg_dump", "-Fc",
                        "-U", "postgres", "-d", "blog"], stdout=dump, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="mode", required=True)
    for command in ("compose", "sqlite", "verify", "restore", "rehearse"):
        sub = commands.add_parser(command)
        sub.add_argument("backup", type=Path)
        sub.add_argument("--status-root", type=Path, default=Path.cwd())
        if command == "sqlite":
            sub.add_argument("--root", type=Path, default=Path.cwd())
            sub.add_argument("--database", type=Path)
        if command == "restore":
            sub.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        execute(args)
    except (OSError, ValueError, KeyError, sqlite3.Error, subprocess.CalledProcessError):
        if args.mode in ("sqlite", "compose", "rehearse"):
            record(args.status_root, "restore-failure" if args.mode == "rehearse" else "backup-failure", {"success": False, "backup": args.backup.name})
        raise


def execute(args):
    backup = args.backup.resolve()
    if args.mode in DATABASE:
        backup.mkdir(parents=True, exist_ok=False)
        if args.mode == "compose":
            copy_compose(backup)
        else:
            copy_sqlite(args, backup)
        manifest = {"version": 1, "type": args.mode, "createdAt": datetime.now(timezone.utc).isoformat(), "files": file_map(backup)}
        (backup / MANIFEST).write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    manifest = verified(backup)
    if args.mode in DATABASE:
        record(args.status_root, "backup", {"success": True, "backup": backup.name, "files": len(manifest["files"])})
    if args.mode == "rehearse":
        result = rehearse(backup)
        record(args.status_root, "restore", {"success": True, **result})
        print(json.dumps(result))
    if args.mode == "restore":
        target = args.destination.resolve()
        if target.is_relative_to(backup):
            raise ValueError("Choose a destination outside the backup directory")
        shutil.copytree(backup, target)
        verified(target)
    print(f"Verified {manifest['type']} backup, {len(manifest['files'])} files.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, sqlite3.Error, subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
