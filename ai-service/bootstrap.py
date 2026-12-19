"""Prepare the MedLink research model on a fresh machine, and check it before a demo.

The UCI Heart Disease files are public (CC BY 4.0) but are not stored in Git. This script puts
them in ai-service/data/, verifies them against the SHA-256 hashes the published model was built
from (the same hashes CI checks), creates the Python environment and trains the model.

  python3 bootstrap.py --check            preflight only: data present and verified, model trained
  python3 bootstrap.py --check-data       preflight of the data only
  python3 bootstrap.py --fetch            download heart+disease.zip from UCI (internet, once)
  python3 bootstrap.py --from PATH        copy from a local heart+disease.zip or folder (offline)
  python3 bootstrap.py --venv             create .venv and install requirements.txt (internet, once)
  python3 bootstrap.py --train            train with the current interpreter, then compare the
                                          holdout with the committed evaluation.json

Standard library only, so it runs before the environment exists.
"""
import argparse
import hashlib
import io
import json
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
UCI_ZIP = "https://archive.ics.uci.edu/static/public/45/heart+disease.zip"
SHA256 = {
    "processed.cleveland.data": "a74b7efa387bc9d108d7d0115d831fe9b414b29ae7124f331b622b4efa0427c8",
    "processed.hungarian.data": "d1ad108f785768cd3d7e82dc522e6f5a61eea93cccfb3a46ee8076f73fc3d796",
    "processed.switzerland.data": "834a405ccf5b66ab4056bb77794adc8df0b7125186454c0a1d002d33c6c3b314",
    "processed.va.data": "e7c93d8d0d2acdadfa4c5e8de768e2191e7f618b952e29623f1f0d5949ff6b8f",
}
ARTIFACT = ROOT / "artifacts" / "random-forest.joblib"
HOW_TO_GET = (
    "Get the UCI Heart Disease files (CC BY 4.0) with one of:\n"
    "  python3 ai-service/bootstrap.py --fetch              (downloads from UCI)\n"
    "  python3 ai-service/bootstrap.py --from heart+disease.zip   (a copy you already have)"
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def problems():
    """Return a list of human-readable problems with ai-service/data, empty when it is ready."""
    issues = []
    for name, expected in SHA256.items():
        path = DATA / name
        if not path.is_file():
            issues.append(f"missing data/{name}")
        elif digest(path.read_bytes()) != expected:
            issues.append(f"data/{name} does not match the verified UCI file")
    return issues


def install(files):
    """Write verified files into data/. `files` maps a file name to its bytes."""
    missing = [name for name in SHA256 if name not in files]
    if missing:
        sys.exit("Not found in the source: " + ", ".join(missing))
    bad = [name for name, expected in SHA256.items() if digest(files[name]) != expected]
    if bad:
        sys.exit("Hash mismatch, nothing was written: " + ", ".join(bad))
    DATA.mkdir(exist_ok=True)
    for name in SHA256:
        (DATA / name).write_bytes(files[name])
    print("Verified and installed:", ", ".join(SHA256))


def from_zip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        return {Path(n).name: archive.read(n) for n in archive.namelist() if Path(n).name in SHA256}


def from_path(source):
    source = Path(source).expanduser()
    if source.is_dir():
        return {name: (source / name).read_bytes() for name in SHA256 if (source / name).is_file()}
    if source.is_file():
        return from_zip(source.read_bytes())
    sys.exit(f"{source} does not exist")


def fetch():
    print("Downloading", UCI_ZIP)
    with urllib.request.urlopen(UCI_ZIP, timeout=60) as response:  # fixed public URL
        return from_zip(response.read())


def make_venv():
    target = ROOT / ".venv"
    if sys.version_info[:2] != (3, 12):
        print(f"Note: CI and the recorded results use Python 3.12; this is {sys.version.split()[0]}.")
    if not (target / "bin" / "python").exists():
        subprocess.run([sys.executable, "-m", "venv", str(target)], check=True)
    python = target / "bin" / "python"
    subprocess.run([str(python), "-m", "pip", "install", "-q", "-r", str(ROOT / "requirements.txt")], check=True)
    print("Python environment ready:", python)


def train():
    issues = problems()
    if issues:
        sys.exit("Cannot train: " + "; ".join(issues) + "\n" + HOW_TO_GET)
    committed = json.loads((ROOT / "evaluation.json").read_text())["holdout"]
    backup = (ROOT / "evaluation.json").read_bytes()
    artifacts = ROOT / "artifacts"
    saved = {p.name: p.read_bytes() for p in artifacts.glob("*") if p.is_file()} if artifacts.is_dir() else {}
    subprocess.run([sys.executable, str(ROOT / "train.py")], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    rebuilt = json.loads((ROOT / "evaluation.json").read_text())["holdout"]
    keys = ("rows", "correct", "confusion")
    diff = {k: (committed[k], rebuilt[k]) for k in keys if committed[k] != rebuilt[k]}
    drift = largest_difference(json.loads(backup), json.loads((ROOT / "evaluation.json").read_text()))
    if diff or not drift <= 1e-12:
        # Never leave a model that does not reproduce the published evaluation: restore the previous artifacts,
        # or remove the new ones so --check fails.
        (ROOT / "evaluation.json").write_bytes(backup)
        for p in artifacts.glob("*"):
            if p.is_file() and p.name not in saved:
                p.unlink()
        for name, data in saved.items():
            (artifacts / name).write_bytes(data)
        sys.exit(f"Retrained evaluation differs from the committed evaluation.json (max drift {drift}): {diff}")
    print("Model trained; holdout reproduced:", {k: rebuilt[k] for k in keys})
    if (ROOT / "evaluation.json").read_bytes() != backup:
        # Parallel tree scoring can change the last floating-point digit of secondary metrics.
        # Keep the runtime and published copies identical only after the full comparison.
        (artifacts / "metrics.json").write_bytes(backup)
        (ROOT / "evaluation.json").write_bytes(backup)
        print(f"Other metrics differed by at most {drift:.1e}; kept the committed evaluation.json.")


def largest_difference(a, b):
    """Largest absolute numeric difference between two JSON values of the same shape."""
    if isinstance(a, dict) and isinstance(b, dict) and a.keys() == b.keys():
        return max([largest_difference(a[k], b[k]) for k in a] or [0.0])
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return max([largest_difference(x, y) for x, y in zip(a, b)] or [0.0])
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        return abs(a - b)
    return 0.0 if a == b else float("inf")


def check():
    issues = problems()
    if not ARTIFACT.is_file():
        issues.append("model not trained (artifacts/random-forest.joblib missing): run bootstrap.py --train")
    if issues:
        print("AI service preflight FAILED:\n  " + "\n  ".join(issues), file=sys.stderr)
        if any(i.startswith(("missing data", "data/")) for i in issues):
            print(HOW_TO_GET, file=sys.stderr)
        return 1
    print("AI service preflight OK: UCI data verified, trained model present.")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--check-data", action="store_true")
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--from", dest="source")
    parser.add_argument("--venv", action="store_true")
    parser.add_argument("--train", action="store_true")
    args = parser.parse_args()
    if args.check_data:
        issues = problems()
        if issues:
            print("UCI data not ready: " + "; ".join(issues) + "\n" + HOW_TO_GET, file=sys.stderr)
            return 1
        print("UCI data verified.")
        return 0
    if not any([args.check, args.fetch, args.source, args.venv, args.train]):
        parser.print_help()
        return 0
    if args.source:
        install(from_path(args.source))
    elif args.fetch:
        install(fetch())
    if args.venv:
        make_venv()
    if args.train:
        train()
    return check() if args.check else 0


if __name__ == "__main__":
    sys.exit(main())
