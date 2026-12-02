"""Locate and verify the Spring-model source used by the demos."""

import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
MODEL_URL = "https://github.com/Haotian-XIAO/Spring-model.git"
MODEL_COMMIT = "463a996e27cd4b33eb37bac8034f1665d721863a"
SOURCE_SHA256 = "6e9825a758ec4d6bbc4b25f55039cd65c52877b1cc67fae0f55585284b0f369d"
PACKAGE = "pulmonary_fibrosis_model"


def model_source(model_path=None):
    """Use a verified local source snapshot, or an installed external checkout."""
    override = model_path or os.environ.get("SPRING_MODEL_PATH")
    path = Path(override).expanduser().resolve() if override else ROOT / "external" / "Spring-model"
    if not (path / PACKAGE).is_dir():
        raise FileNotFoundError(
            f"Spring-model source missing at {path}. Run python demos/get_model.py "
            "--fetch from the repository root, or set SPRING_MODEL_PATH to a local pinned snapshot."
        )
    digest = hashlib.sha256()
    for source in sorted((path / PACKAGE).glob("*.py")):
        digest.update(source.name.encode("utf-8"))
        digest.update(source.read_bytes())
    if digest.hexdigest() != SOURCE_SHA256:
        raise ValueError(f"{path} does not match the model sources at {MODEL_COMMIT}.")
    loaded = sys.modules.get(PACKAGE)
    if loaded is not None and Path(loaded.__file__).resolve().parent != path / PACKAGE:
        raise RuntimeError("A different Spring-model was already imported. Restart the kernel.")
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))
    return path


def fetch_model():
    """Fetch the pinned checkout for readers who opt into simulation."""
    target = ROOT / "external" / "Spring-model"
    if not target.exists():
        target.parent.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=target.parent) as temp_dir:
            checkout = Path(temp_dir) / target.name
            subprocess.run(["git", "clone", "--no-checkout", MODEL_URL, str(checkout)], check=True)
            subprocess.run(["git", "-C", str(checkout), "checkout", "--detach", MODEL_COMMIT], check=True)
            checkout.rename(target)
    head = subprocess.check_output(
        ["git", "-C", str(target), "rev-parse", "HEAD"], text=True
    ).strip()
    if head != MODEL_COMMIT:
        raise ValueError(f"{target} is at {head}. Check out {MODEL_COMMIT} before continuing.")
    return model_source(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="Clone the pinned source from GitHub.")
    args = parser.parse_args()
    print(fetch_model() if args.fetch else model_source())
