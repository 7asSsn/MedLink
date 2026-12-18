"""Loopback-only serving for the MedLink Random Forest research demo."""
import json
import os
from pathlib import Path

import joblib
import pandas as pd
from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from sklearn.ensemble import RandomForestClassifier

from bootstrap import largest_difference
from train import CATEGORY_CODES, FEATURES, NUMERIC_FEATURES, MODEL_VERSION

ARTIFACTS = Path(__file__).resolve().parent / "artifacts"
model = joblib.load(ARTIFACTS / "random-forest.joblib")
metrics = json.loads((ARTIFACTS / "metrics.json").read_text())


def verify_bundle(estimator, measured, published):
    # Local, trusted artifacts only. Reject a stale bundle before serving health or predictions.
    if (type(estimator) is not RandomForestClassifier
            or measured.get("model_version") != MODEL_VERSION
            or measured.get("model_name") != "RandomForestClassifier"
            or measured.get("feature_names") != FEATURES
            or list(estimator.feature_names_in_) != FEATURES
            or list(estimator.classes_) != [0, 1]
            or estimator.random_state != measured["random_state"]
            or len(estimator.estimators_) != measured["forest_parameters"]["n_estimators"]
            or any(estimator.get_params()[key] != value
                   for key, value in measured["forest_parameters"].items())
            or not largest_difference(measured, published) <= 1e-12):
        raise RuntimeError("Assessment model or evaluation mismatch. Rebuild the local artifacts.")


verify_bundle(model, metrics, json.loads((ARTIFACTS.parent / "evaluation.json").read_text()))
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 4096


@app.after_request
def prevent_caching(response):
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Server"] = "medlink-assessment"
    return response


@app.errorhandler(HTTPException)
def http_error(error):
    # JSON for every framework error (413 oversized body, 404, 405, ...); never an HTML page.
    # Keep the framework's headers (for example Allow on a 405) and replace only the body.
    response = error.get_response()
    response.data = jsonify(error=error.name).get_data()
    response.content_type = "application/json"
    return response


@app.errorhandler(Exception)
def unexpected_error(error):
    # Fixed message only: no exception text, paths or stack traces reach the client.
    app.logger.error("Unhandled %s", type(error).__name__)
    return jsonify(error="The assessment service is unavailable."), 500


@app.get("/api/assessment/health")
def health():
    return jsonify(ready=True, model=metrics["model_version"])


def unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate assessment input")
    return fields


@app.post("/api/assessment")
def assess():
    try:
        data = json.loads(request.get_data(), object_pairs_hook=unique_fields) if request.is_json else None
    except (ValueError, RecursionError):
        return jsonify(error="Provide valid JSON with each input exactly once."), 400
    if not isinstance(data, dict) or set(data) != set(FEATURES):
        return jsonify(error="Provide all six assessment inputs."), 400
    if any(type(data[key]) not in (int, float) or not 0 < data[key] <= 1000
           for key in NUMERIC_FEATURES):
        return jsonify(error="Measurements must be positive numbers in the displayed units."), 400
    # Exact int type: rejects booleans, floats and strings for the coded inputs.
    if any(type(data[key]) is not int or data[key] not in codes for key, codes in CATEGORY_CODES.items()):
        return jsonify(error="Choose sex and chest pain type from the listed options."), 400
    if int(data["age"]) != data["age"]:
        return jsonify(error="Enter age in whole years."), 400
    outside_training_range = {
        feature: {
            "value": data[feature],
            **metrics["input_ranges"][feature],
        }
        for feature in NUMERIC_FEATURES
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
        cross_validation=metrics["cross_validation"]["random_forest"]["accuracy"],
        model=metrics["model_version"],
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("MEDLINK_AI_PORT", "5187")))
