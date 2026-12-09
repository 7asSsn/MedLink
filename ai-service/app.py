"""Loopback-only serving for the MedLink Random Forest research demo."""
import json
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request

from train import FEATURES

ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
model = joblib.load(ARTIFACTS / "random-forest.joblib")
metrics = json.loads((ARTIFACTS / "metrics.json").read_text())
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096


@app.after_request
def prevent_caching(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/assessment/health")
def health():
    return jsonify(ready=True, model=metrics["model_version"])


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
    outside_training_range = {
        feature: {
            "value": data[feature],
            **metrics["input_ranges"][feature],
        }
        for feature in FEATURES
        if not metrics["input_ranges"][feature]["min"] <= data[feature] <= metrics["input_ranges"][feature]["max"]
    }
    if outside_training_range:
        return jsonify(
            error="One or more values are outside the range in the Cleveland records used for this demo.",
            fields=outside_training_range,
        ), 422

    values = pd.DataFrame([data], columns=FEATURES)
    prediction = model.predict(values)[0]
    prediction_index = list(model.classes_).index(prediction)
    model_score = float(model.predict_proba(values)[0][prediction_index])
    return jsonify(
        disease_pattern=bool(prediction),
        model_score=model_score,
        holdout=metrics["holdout"],
        model=metrics["model_version"],
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5187)
