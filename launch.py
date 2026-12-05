"""Create a local GIS environment, then launch the offline Detailed Analysis engine."""
from __future__ import annotations

import os
import pathlib
import subprocess
import sys
import venv

ROOT = pathlib.Path(__file__).resolve().parent


def has_gis(python):
    check = (
        "import sys, shapely, pyproj;"
        "expected = '3.7.2' if sys.version_info[:2] == (3, 11) else '3.8.0';"
        "raise SystemExit(int(shapely.__version__ != '2.2.0' or pyproj.__version__ != expected))"
    )
    return subprocess.run([str(python), "-c", check], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0


def main():
    if sys.version_info < (3, 11):
        raise SystemExit("Python 3.11 or newer is required. Install Python from https://www.python.org/downloads/ and run again.")
    env = ROOT / ".venv"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.exists():
        print("Preparing the local analysis environment…", flush=True)
        try:
            venv.EnvBuilder(with_pip=True).create(env)
        except Exception as exc:
            raise SystemExit(f"Could not create the Python environment: {exc}") from exc
    if not has_gis(python):
        print("First run: installing the GIS packages. Internet is needed for this setup only.", flush=True)
        result = subprocess.run([str(python), "-m", "pip", "install", "--only-binary=:all:", "-r", str(ROOT / "requirements.txt")])
        if result.returncode or not has_gis(python):
            raise SystemExit("The GIS setup did not finish. Check the installation log above for details. No research data was changed.")
    return subprocess.call([str(python), str(ROOT / "app.py"), *sys.argv[1:]], cwd=ROOT)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        pass
