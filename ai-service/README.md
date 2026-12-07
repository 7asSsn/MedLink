# MedLink AutoGluon demo

The processed files in [data](data) come from [Janosi et al., Heart Disease, UCI Machine Learning Repository](https://doi.org/10.24432/C52P4X), licensed CC BY 4.0. The original column definitions are in data/heart-disease.names. The trainer selects age, trestbps, chol and thalach and maps num > 0 to the positive historical disease label.

## Run locally

Use Python 3.12 and install requirements.txt in a virtual environment. Run python ai-service/train.py from the repository root to produce ai-service/artifacts/model and ai-service/artifacts/metrics.json. Use a fresh artifacts directory for a new evaluation run. Then run python ai-service/app.py and start Vite from frontend with npm run dev -- --port 5186. Open http://127.0.0.1:5186/assessment. Both services bind to loopback. The frontend route is open within the local demo. It does not save uploaded files, measurements or outputs to Firebase.

## Evaluation

AutoGluon 1.6.1 selected WeightedEnsemble_L2 by five-fold validation accuracy on 242 Cleveland records. The 61-record Cleveland holdout was excluded from model selection. The fitted ensemble scored 77.0% on that holdout, 60.0% on 270 complete Hungarian records and 79.4% on 102 complete VA records. VA balanced accuracy was 63.6%, reflecting poorer performance on the minority class. See [evaluation.json](evaluation.json) for counts, ROC AUC and confusion matrices. Missing or nonpositive feature records were excluded. Switzerland had zero complete cases under that rule. This benchmark has no prospective clinical validation.

## Upload contract

Use synthetic records. A single-row CSV uses age,trestbps,chol,thalach with units years, mmHg, mg/dL and bpm. PDF, JPG and PNG are parsed in the browser. PDF text and OCR suggestions use explicit labels and units. Enter age manually when a report is used. Review any extracted values and fill missing fields before assessment. Vite proxies only the confirmed numeric inputs to Flask.
