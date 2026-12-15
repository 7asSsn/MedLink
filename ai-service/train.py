"""Train and evaluate MedLink's six-input Random Forest research model."""
import json
import math
from importlib.metadata import version
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
NUMERIC_FEATURES = ["age", "trestbps", "chol", "thalach"]
# UCI codes: sex 1 = male, 0 = female; cp (chest pain type) 1 = typical angina,
# 2 = atypical angina, 3 = non-anginal pain, 4 = asymptomatic.
CATEGORY_CODES = {"sex": (0, 1), "cp": (1, 2, 3, 4)}
FEATURES = NUMERIC_FEATURES + list(CATEGORY_CODES)
TARGET = "disease"
SITES = ("cleveland", "hungarian", "switzerland", "va")
SEED = 42
MODEL_VERSION = "medlink-random-forest-6f-v2"
DATASET_CITATION = (
    "Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1989). "
    "Heart Disease. UCI Machine Learning Repository. DOI: 10.24432/C52P4X."
)


def load_site(site):
    """Load the UCI processed file, using the six UI inputs and the label."""
    path = ROOT / "data" / f"processed.{site}.data"
    if not path.is_file():
        raise SystemExit(
            f"Missing {path.relative_to(ROOT)}. The UCI Heart Disease files are not stored in Git.\n"
            "Run `python3 bootstrap.py --fetch` (download from UCI) or "
            "`python3 bootstrap.py --from <heart+disease.zip or folder>`; both verify the files."
        )
    rows = pd.read_csv(path, header=None, na_values="?")
    rows = rows.iloc[:, [0, 3, 4, 7, 1, 2, 13]].apply(pd.to_numeric, errors="coerce")
    rows.columns = FEATURES + [TARGET]
    valid = rows[NUMERIC_FEATURES].gt(0).all(axis=1) & rows[TARGET].isin(range(5))
    for feature, codes in CATEGORY_CODES.items():
        valid &= rows[feature].isin(codes)
    clean = rows.loc[valid].copy()
    clean[TARGET] = clean[TARGET].gt(0).astype(int)
    return len(rows), clean


def wilson_interval(correct, total, z=1.959963984540054):
    """Return a 95% Wilson interval for the observed binary accuracy."""
    if total == 0:
        return [0.0, 0.0]
    observed = correct / total
    denominator = 1 + z * z / total
    center = (observed + z * z / (2 * total)) / denominator
    margin = z * math.sqrt(observed * (1 - observed) / total + z * z / (4 * total * total)) / denominator
    return [round(max(0.0, center - margin), 4), round(min(1.0, center + margin), 4)]


def measure(model, data):
    x, y = data[FEATURES], data[TARGET]
    predicted = model.predict(x)
    positive_index = list(model.classes_).index(1)
    probability = model.predict_proba(x)[:, positive_index]
    tn, fp, fn, tp = confusion_matrix(y, predicted, labels=[0, 1]).ravel()
    correct = int((y == predicted).sum())
    rows = int(len(y))
    return {
        "rows": rows,
        "correct": correct,
        "accuracy": float(accuracy_score(y, predicted)),
        "accuracy_95_wilson": wilson_interval(correct, rows),
        "balanced_accuracy": float(balanced_accuracy_score(y, predicted)),
        "precision_disease_present": float(precision_score(y, predicted, zero_division=0)),
        "recall_disease_present": float(recall_score(y, predicted, zero_division=0)),
        "specificity_disease_absent": float(tn / (tn + fp)) if tn + fp else 0.0,
        "f1_disease_present": float(f1_score(y, predicted, zero_division=0)),
        "roc_auc": float(roc_auc_score(y, probability)) if y.nunique() == 2 else None,
        "brier_score": float(brier_score_loss(y, probability)),
        "confusion": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def cross_validation_summary(estimator, x, y):
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED + 1)
    scores = cross_validate(
        estimator,
        x,
        y,
        cv=folds,
        scoring={
            "accuracy": "accuracy",
            "balanced_accuracy": "balanced_accuracy",
            "roc_auc": "roc_auc",
        },
        n_jobs=-1,
        error_score="raise",
    )
    return {
        metric: {
            "mean": float(scores[f"test_{metric}"].mean()),
            "std": float(scores[f"test_{metric}"].std(ddof=1)),
        }
        for metric in ("accuracy", "balanced_accuracy", "roc_auc")
    }


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n")


def main():
    cohorts = {site: load_site(site) for site in SITES}
    cleveland = cohorts["cleveland"][1]

    # Remove repeated input vectors before splitting so one vector cannot
    # appear on both sides of the Cleveland holdout.
    duplicates = cleveland.duplicated(FEATURES, keep=False)
    clean = cleveland.loc[~duplicates].copy()
    train, holdout = train_test_split(
        clean,
        test_size=0.2,
        stratify=clean[TARGET],
        random_state=SEED,
    )

    forest = RandomForestClassifier(
        n_estimators=500,
        criterion="gini",
        max_features="sqrt",
        min_samples_leaf=3,
        class_weight="balanced",
        random_state=SEED,
        n_jobs=-1,
    )
    baseline = make_pipeline(
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=2000, random_state=SEED),
    )
    x_train, y_train = train[FEATURES], train[TARGET]
    input_ranges = {
        feature: {
            "min": float(x_train[feature].min()),
            "max": float(x_train[feature].max()),
        }
        for feature in NUMERIC_FEATURES
    }
    validation = {
        "split": "5-fold stratified cross-validation on training records only",
        "random_forest": cross_validation_summary(forest, x_train, y_train),
        "logistic_regression_baseline": cross_validation_summary(baseline, x_train, y_train),
    }

    # Do not use holdout results to tune the model. Fit the requested forest
    # once on the training partition, then report the untouched holdout.
    forest.fit(x_train, y_train)
    holdout_metrics = measure(forest, holdout)
    external = {}
    for site in ("hungarian", "switzerland", "va"):
        records = cohorts[site][1]
        known_cleveland = pd.MultiIndex.from_frame(clean[FEATURES])
        novel_mask = ~pd.MultiIndex.from_frame(records[FEATURES]).isin(known_cleveland)
        novel = records.loc[novel_mask]
        external[site] = {
            "eligible_records": int(len(records)),
            "novel_records_after_overlap_exclusion": int(len(novel)),
            "metrics": measure(forest, novel) if len(novel) and novel[TARGET].nunique() == 2 else None,
        }

    metrics = {
        "model_name": "RandomForestClassifier",
        "model_version": MODEL_VERSION,
        "training_rows": int(len(train)),
        "feature_names": FEATURES,
        "input_ranges": input_ranges,
        "category_codes": {feature: list(codes) for feature, codes in CATEGORY_CODES.items()},
        "target_definition": "num > 0: positive historical angiographic disease label; num = 0: absent label",
        "dataset": {
            "name": "UCI Heart Disease, processed Cleveland cohort",
            "doi": "10.24432/C52P4X",
            "license": "CC BY 4.0",
            "citation": DATASET_CITATION,
        },
        "random_state": SEED,
        "forest_parameters": {
            "n_estimators": 500,
            "criterion": "gini",
            "max_features": "sqrt",
            "min_samples_leaf": 3,
            "class_weight": "balanced",
        },
        "cross_validation": validation,
        "holdout": holdout_metrics,
        "data_audit": {
            site: {"total_rows": int(total), "eligible_records": int(len(records))}
            for site, (total, records) in cohorts.items()
        },
        "external": external,
        "interpretation": (
            "Metrics describe prediction of the historical dataset label. "
            "The per-entry Random Forest score is an uncalibrated model output, not prospective "
            "clinical validation, a diagnosis, or an individual disease probability."
        ),
    }

    artifacts = ROOT / "artifacts"
    artifacts.mkdir(exist_ok=True)
    joblib.dump(forest, artifacts / "random-forest.joblib", compress=3)
    write_json(artifacts / "metrics.json", metrics)
    write_json(artifacts / "model-metadata.json", {
        "model_name": metrics["model_name"],
        "model_version": MODEL_VERSION,
        "feature_names": FEATURES,
        "input_ranges": input_ranges,
        "category_codes": {feature: list(codes) for feature, codes in CATEGORY_CODES.items()},
        "target_definition": metrics["target_definition"],
        "dataset": metrics["dataset"],
        "training_rows": metrics["training_rows"],
        "random_state": SEED,
        "scikit_learn_version": version("scikit-learn"),
    })
    write_json(ROOT / "evaluation.json", metrics)
    print(json.dumps(metrics, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
