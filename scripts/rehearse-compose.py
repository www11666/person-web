"""Rehearse a Compose backup in fresh project-scoped volumes, without starting the app."""
import argparse
import subprocess
import tempfile
import uuid
from pathlib import Path
from runpy import run_path

backup_tools = run_path(str(Path(__file__).with_name("site-backup.py")))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("backup", type=Path)
args = parser.parse_args()
backup = args.backup.resolve()
manifest = backup_tools["verified"](backup)
if manifest["type"] != "compose":
    parser.error("Expected a Compose backup")
project = "blog-restore-" + uuid.uuid4().hex
compose = ["docker", "compose", "-f", "docker-compose.yml", "-p", project]
print(f"Isolated restore project: {project}", flush=True)
subprocess.run([*compose, "up", "-d", "--wait", "db"], check=True)
with (backup / "database.dump").open("rb") as dump:
    subprocess.run([*compose, "exec", "-T", "db", "pg_restore", "--exit-on-error",
                    "--single-transaction", "-U", "postgres", "-d", "blog"], stdin=dump, check=True)
subprocess.run([*compose, "create", "--build", "--no-recreate", "app"], check=True)
app = subprocess.check_output([*compose, "ps", "-aq", "app"], text=True).strip()
with tempfile.TemporaryDirectory() as temp:
    for name in backup_tools["MEDIA"]:
        subprocess.run(["docker", "cp", str(backup / name) + "/.", f"{app}:/app/{name}"], check=True)
        check = Path(temp) / name
        check.mkdir(parents=True)
        subprocess.run(["docker", "cp", f"{app}:/app/{name}/.", str(check)], check=True)
        if backup_tools["file_map"](check) != backup_tools["file_map"](backup / name):
            raise ValueError(f"Restored files differ in {name}")
subprocess.run([*compose, "exec", "-T", "db", "psql", "-U", "postgres", "-d", "blog",
                "-c", 'SELECT count(*) AS restored_wallpapers FROM "Wallpaper"'], check=True)
print(f"Verified database import and both upload volumes for {project}")
