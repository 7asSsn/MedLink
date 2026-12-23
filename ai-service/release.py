"""Cloud Run entry point. Validate trusted bytes before importing the joblib loader."""
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODEL_SHA = "ec846f0d07e8b5761a65df11fabce986e2f688b5701778ba70184d2f0e491877"
REPORT_SHA = "abd5bee7f14148918c2a918a708b02badfcaa8ac6818fc45d3aaf0fcd01fa763"


def verify(root):
    for name, digest in (("artifacts/random-forest.joblib", MODEL_SHA),
                         ("evaluation.json", REPORT_SHA), ("artifacts/metrics.json", REPORT_SHA)):
        if sha256((root / name).read_bytes()).hexdigest() != digest:
            raise RuntimeError(f"Unexpected release file: {name}")


def create_app():
    verify(ROOT)
    from app import app

    @app.after_request
    def identify(response):
        response.headers["X-MedLink-Model-SHA256"] = MODEL_SHA
        return response

    return app
