"""Loopback-only serving for the MedLink research demo."""
import json
from pathlib import Path

import pandas as pd
from autogluon.tabular import TabularPredictor
from flask import Flask, jsonify, request

from train import FEATURES

ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
model = TabularPredictor.load(str(ARTIFACTS / "model"))
metrics = json.loads((ARTIFACTS / "metrics.json").read_text())
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096


@app.after_request
def prevent_caching(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/assessment/health")
def health():
    return jsonify(ready=True, model=metrics["selected_model"])


@app.post("/api/assessment")
def assess():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or set(data) != set(FEATURES):
        return jsonify(error="Provide all four clinical measurements."), 400
    if any(type(data[key]) not in (int, float) or not 0 < data[key] <= 1000
           for key in FEATURES):
        return jsonify(error="Measurements must be positive numbers in the displayed units."), 400
    if int(data["age"]) != data["age"]:
        return jsonify(error="Enter age in whole years."), 400
    if not 29 <= data["age"] <= 77:
        return jsonify(error="The Cleveland demo covers ages 29–77."), 400
    predicted = int(model.predict(pd.DataFrame([data], columns=FEATURES)).iloc[0])
    return jsonify(disease_pattern=bool(predicted), holdout=metrics["holdout"],
                   model=metrics["selected_model"])


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5187)
