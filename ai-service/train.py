"""Train and evaluate MedLink's four-feature research classifier."""
import json
from pathlib import Path

import pandas as pd
from autogluon.tabular import TabularPredictor
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix, roc_auc_score
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parent
FEATURES = ["age", "trestbps", "chol", "thalach"]
TARGET = "disease"
SITES = ("cleveland", "hungarian", "switzerland", "va")


def load_site(site):
    rows = pd.read_csv(ROOT / "data" / f"processed.{site}.data", header=None, na_values="?")
    rows = rows.iloc[:, [0, 3, 4, 7, 13]].apply(pd.to_numeric, errors="coerce")
    rows.columns = FEATURES + [TARGET]
    valid = rows[FEATURES].gt(0).all(axis=1) & rows[TARGET].isin(range(5))
    return len(rows), rows.loc[valid].assign(disease=lambda data: data.disease.gt(0).astype(int))


def measure(model, data):
    x, y = data[FEATURES], data[TARGET]
    predicted = model.predict(x)
    tn, fp, fn, tp = confusion_matrix(y, predicted, labels=[0, 1]).ravel()
    return {
        "rows": len(y), "correct": int((y == predicted).sum()),
        "accuracy": accuracy_score(y, predicted),
        "balanced_accuracy": balanced_accuracy_score(y, predicted),
        "roc_auc": roc_auc_score(y, model.predict_proba(x)[1]),
        "confusion": dict(zip(("tn", "fp", "fn", "tp"), map(int, (tn, fp, fn, tp)))),
    }


def main():
    cohorts = {site: load_site(site) for site in SITES}
    cleveland = cohorts["cleveland"][1]
    # Keep indistinguishable feature vectors together across all evaluation boundaries.
    duplicates = cleveland.duplicated(FEATURES, keep=False)
    clean = cleveland.loc[~duplicates]
    train, test = train_test_split(clean, test_size=0.2, stratify=clean[TARGET], random_state=42)
    output = ROOT / "artifacts"
    output.mkdir(exist_ok=True)
    model = TabularPredictor(label=TARGET, path=str(output / "model"), problem_type="binary", eval_metric="accuracy")
    model.fit(train, presets="medium", num_bag_folds=5, num_stack_levels=0,
              hyperparameters={"CAT": {}, "RF": {}, "XT": {}, "LR": {}},
              num_cpus=4, num_gpus=0, time_limit=180)
    metrics = {
        "selected_model": model.model_best,
        "validation_accuracy": float(model.leaderboard().set_index("model").loc[model.model_best, "score_val"]),
        "train_rows": len(train),
        "cleveland_duplicate_rows_excluded": int(duplicates.sum()),
        "holdout": measure(model, test),
        "data_audit": {site: {"total": total, "complete": len(data)} for site, (total, data) in cohorts.items()},
        "external": {},
    }
    for site in ("hungarian", "va"):
        data = cohorts[site][1]
        novel = data.loc[~pd.MultiIndex.from_frame(data[FEATURES]).isin(pd.MultiIndex.from_frame(clean[FEATURES]))]
        metrics["external"][site] = measure(model, novel)
    (output / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
