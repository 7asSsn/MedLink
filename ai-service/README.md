# MedLink Random Forest research model

## Dataset

The project includes the processed Cleveland cohort at `data/processed.cleveland.data`. It is part of the [UCI Heart Disease dataset](https://archive.ics.uci.edu/dataset/45/heart+disease), which contains 303 Cleveland records and 13 model features plus the target. UCI licenses the dataset under CC BY 4.0; retain the attribution below when sharing it:

> Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1989). *Heart Disease*. UCI Machine Learning Repository. https://doi.org/10.24432/C52P4X.

The data is historical and anonymized. This app uses four columns so they match the assessment form: `age` (years), `trestbps` (resting systolic blood pressure, mmHg), `chol` (total cholesterol, mg/dL), and `thalach` (maximum exercise-test heart rate, bpm). The dataset's `num` label is 0–4; training maps `num == 0` to “label absent” and `num > 0` to “label present.” This predicts the historical dataset label; it does not estimate future risk or establish a patient's diagnosis.

To obtain the dataset again, use the UCI page above and download its files. The equivalent Python package is `ucimlrepo` with `fetch_ucirepo(id=45)`. The current project already has the processed Cleveland file locally, so normal training does not need a network download.

## Train and run locally

From `ai-service/`, create a Python 3.12 environment and install `requirements.txt`. Then run:

```sh
python3 train.py
python3 app.py
```

Training writes the trusted local model to `artifacts/random-forest.joblib`, metadata to `artifacts/model-metadata.json`, detailed metrics to `artifacts/metrics.json`, and a reproducible summary to `evaluation.json`. Flask binds only to `127.0.0.1:5187`. Start Vite from `frontend/` on port 5186 and open `http://127.0.0.1:5186/assessment`.

## Evaluation protocol

The script removes repeated four-measurement vectors before creating a stratified 80/20 Cleveland split with seed 42. It compares Random Forest and a scaled Logistic Regression baseline using five-fold cross-validation on the training partition only. The requested Random Forest is then fit on that training partition once; the holdout is not used for tuning. It also reports performance on non-overlapping eligible records from the Hungarian, Switzerland and VA cohorts when a cohort has both classes.

Metrics include accuracy with a Wilson 95% interval, balanced accuracy, precision, recall, specificity, F1, ROC AUC, Brier score and confusion counts. The Brier score is a probability-quality summary, not evidence that individual probabilities are clinically calibrated. The API returns the binary research label, the Random Forest's per-entry class score, and cohort-level holdout metrics. The class score is an uncalibrated model output, not a personal disease probability or diagnosis.

All records with missing or nonpositive values in any of the four required measurements are excluded from training and evaluation. Age input remains reviewable up to 130 in the UI, but inference is limited to the training-partition ranges shown in `artifacts/model-metadata.json` and requires all four measured fields. The current ranges are age 29–77 years, systolic pressure 94–200 mmHg, cholesterol 126–564 mg/dL, and exercise-test heart rate 71–202 bpm. Reports are parsed in the browser; only confirmed numbers are sent to the loopback Flask service.
