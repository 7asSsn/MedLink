# MedLink Random Forest research model

## Dataset

Training uses the four processed cohort files (Cleveland, Hungarian, Switzerland, VA) of the [UCI Heart Disease dataset](https://archive.ics.uci.edu/dataset/45/heart+disease). Cleveland has 303 records and 13 model features plus the target. The files are **not stored in Git or in the source package**; `bootstrap.py` installs them after checking the SHA-256 hashes of the exact files the recorded model was built from (the same hashes CI checks). UCI licenses the dataset under CC BY 4.0; retain the attribution below when sharing it:

> Janosi, A., Steinbrunn, W., Pfisterer, M., & Detrano, R. (1989). *Heart Disease*. UCI Machine Learning Repository. https://doi.org/10.24432/C52P4X.

The data is historical and anonymized. This app uses six columns so they match the assessment form: `age` (years), `trestbps` (resting systolic blood pressure, mmHg), `chol` (total cholesterol, mg/dL), `thalach` (maximum exercise-test heart rate, bpm), `sex` (1 male, 0 female) and `cp` (chest pain type: 1 typical angina, 2 atypical angina, 3 non-anginal pain, 4 asymptomatic). Version `medlink-random-forest-6f-v2` added `sex` and `cp` on 2026-12-15 (owner decision): with the same split and forest settings, the Cleveland holdout rose from 73.8% (45/61) to 83.6% (51/61) and five-fold CV from 62.4% to 75.6%. The dataset's `num` label is 0–4; training maps `num == 0` to “label absent” and `num > 0` to “label present.” This predicts the historical dataset label; it does not estimate future risk or establish a patient's diagnosis.

Get the files with either command (both verify the hashes and write nothing on a mismatch):

```sh
python3 bootstrap.py --fetch                       # download heart+disease.zip from UCI
python3 bootstrap.py --from /path/to/heart+disease.zip   # offline, from a copy you already have
```

## Train and run locally

From `ai-service/`:

```sh
python3.12 bootstrap.py --venv                     # .venv with requirements.txt (internet once)
.venv/bin/python bootstrap.py --train --check      # train, confirm the holdout reproduces, preflight
.venv/bin/python app.py                            # serve on 127.0.0.1:5187 (MEDLINK_AI_PORT to change)
.venv/bin/python -m unittest discover -s tests     # API hardening tests
```

`bootstrap.py --check` is the offline preflight before a presentation: it fails with instructions if
the data or the trained model is missing. Retraining reproduces the holdout exactly (51/61 correct);
secondary metrics can differ in the last floating-point digit between runs (parallel tree scoring),
so `--train` keeps the committed `evaluation.json` when only those differ and reports the size of the
difference.

Training writes the trusted local model to `artifacts/random-forest.joblib`, metadata to `artifacts/model-metadata.json`, detailed metrics to `artifacts/metrics.json`, and a reproducible summary to `evaluation.json`. Flask binds only to `127.0.0.1:5187`. For the whole app use `scripts/demo.sh` (see `docs/SETUP.md`).

## Evaluation protocol

The script removes repeated six-input vectors before creating a stratified 80/20 Cleveland split with seed 42. It compares Random Forest and a scaled Logistic Regression baseline using five-fold cross-validation on the training partition only. The requested Random Forest is then fit on that training partition once; the holdout is not used for tuning. It also reports performance on non-overlapping eligible records from the Hungarian, Switzerland and VA cohorts when a cohort has both classes.

Metrics include accuracy with a Wilson 95% interval, balanced accuracy, precision, recall, specificity, F1, ROC AUC, Brier score and confusion counts. The Brier score is a probability-quality summary, not evidence that individual probabilities are clinically calibrated. The API returns the binary research label, the Random Forest's per-entry class score, and cohort-level holdout metrics. The class score is an uncalibrated model output, not a personal disease probability or diagnosis.

All records with missing or nonpositive values in any of the four measurements, or a `sex`/`cp` code outside the listed values, are excluded from training and evaluation. Age input remains reviewable up to 130 in the UI, but inference is limited to the training-partition ranges shown in `artifacts/model-metadata.json` and requires all six inputs; the API accepts only the integer codes listed above for `sex` and `cp`. The current ranges are age 29–77 years, systolic pressure 94–200 mmHg, cholesterol 126–564 mg/dL, and exercise-test heart rate 71–202 bpm. Reports are parsed in the browser; only confirmed values are sent to the loopback Flask service. Chest pain type is the clinician's classification: the form asks patients to use the type their doctor recorded, not to guess.

Current results (`evaluation.json`): Cleveland holdout 83.6% (51/61; Wilson 95% 72.4–90.8%; ROC AUC 0.913; sensitivity 82.1%, specificity 84.8%). Five-fold CV on the training partition: Random Forest 75.6% ± 2.7, Logistic Regression baseline 75.6% ± 6.8. External, non-overlapping records: Hungary 74.8% (202/270), VA 81.4% (83/102; balanced accuracy 64.9%, close to the VA positive rate of 77%, so weak evidence of skill there). No Swiss records are eligible (cholesterol recorded as 0). The holdout is one favourable 61-record split; the CV figure is the more conservative estimate. An exploratory comparison of boosting models (scikit-learn GradientBoosting, HistGradientBoosting, CatBoost; repeated 5-fold CV on all 303 Cleveland records, not committed) found no meaningful gain over the Random Forest: all were within fold variability (about 75.7–76.7%). In this referral cohort chest pain type 4 ("asymptomatic") has the highest disease-label rate (73%), so the form labels it as a clinician classification, not a lay "no chest pain" answer.
