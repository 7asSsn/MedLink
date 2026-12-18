"""Local, read-only nested CV on the existing six-feature training split."""
import json
from statistics import mean

from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix, roc_auc_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split

from bootstrap import DATA, SHA256, digest
from train import FEATURES, SEED, TARGET, load_site


def forest():
    return RandomForestClassifier(n_estimators=500, min_samples_leaf=3, max_features="sqrt",
                                  class_weight="balanced", random_state=SEED, n_jobs=1)


def experiment():
    name = "processed.cleveland.data"
    if digest((DATA / name).read_bytes()) != SHA256[name]:
        raise ValueError("Unexpected local dataset")
    _, frame = load_site("cleveland")
    clean = frame.drop_duplicates(FEATURES, keep=False)
    train, reserved = train_test_split(clean, test_size=0.2, stratify=clean[TARGET], random_state=SEED)
    if (len(train), len(reserved)) != (242, 61) or not train.index.intersection(reserved.index).empty:
        raise ValueError("Split drift")
    x, y = train[FEATURES], train[TARGET]
    grid = {"min_samples_leaf": [3, 8], "max_features": ["sqrt", 1.0],
            "class_weight": ["balanced", None]}
    results = {"baseline": [], "selection": [], "nominal_cp": []}
    outer = StratifiedKFold(5, shuffle=True, random_state=SEED + 1)
    for fit, test in outer.split(x, y):
        inner = StratifiedKFold(3, shuffle=True, random_state=SEED + 2)
        search = GridSearchCV(forest(), grid, scoring="accuracy", cv=inner,
                              n_jobs=3, error_score="raise", refit=True)
        # Exploratory follow-up. cp is a category, not an ordered severity.
        nominal = make_pipeline(ColumnTransformer([
            ("cp", OneHotEncoder(categories=[[1, 2, 3, 4]], sparse_output=False), ["cp"])
        ], remainder="passthrough"), forest())
        for label, estimator in [("baseline", forest()), ("selection", search), ("nominal_cp", nominal)]:
            estimator.fit(x.iloc[fit], y.iloc[fit])
            pred = estimator.predict(x.iloc[test])
            prob = estimator.predict_proba(x.iloc[test])[:, 1]
            truth = y.iloc[test]
            results[label].append(dict(accuracy=accuracy_score(truth, pred),
                balanced=balanced_accuracy_score(truth, pred), auc=roc_auc_score(truth, prob),
                counts=confusion_matrix(truth, pred, labels=[0, 1]).ravel().tolist(),
                params=getattr(estimator, "best_params_", {})))
    for label, folds in results.items():
        tn, fp, fn, tp = map(sum, zip(*(fold["counts"] for fold in folds)))
        if tn + fp + fn + tp != len(train):
            raise ValueError("Incomplete coverage")
        print(json.dumps(dict(model=label, correct=tn+tp, rows=len(train), tn=tn, fp=fp, fn=fn, tp=tp,
            means={k: mean(f[k] for f in folds) for k in ("accuracy", "balanced", "auc")}, folds=folds)))


if __name__ == "__main__":
    experiment()
