"""Hardening tests for the assessment API. Run from ai-service/: python -m unittest discover -s tests

Requires the trained artifacts (python train.py). Uses Flask's test client only; no network."""
import json
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as service  # noqa: E402

VALID = {"age": 50, "trestbps": 120, "chol": 200, "thalach": 150, "sex": 1, "cp": 3}


class AssessmentApi(unittest.TestCase):
    def setUp(self):
        self.client = service.app.test_client()

    def post(self, body, **kw):
        return self.client.post("/api/assessment", data=body, content_type=kw.pop("content_type", "application/json"))

    def test_health_matches_verified_forest(self):
        response = self.client.get("/api/assessment/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"ready": True, "model": service.MODEL_VERSION})
        self.assertIs(type(service.model), service.RandomForestClassifier)

    def test_rejects_wrong_model_or_metrics_at_startup(self):
        m = service.metrics
        for bad in [dict(m, model_version="wrong-demo"), dict(m, feature_names=[]),
                    dict(m, holdout=dict(m["holdout"], accuracy=1))]:
            with self.assertRaises(RuntimeError):
                service.verify_bundle(service.model, bad, m)
        with self.assertRaises(RuntimeError):
            service.verify_bundle(object(), m, m)

    def test_valid_request_still_works(self):  # positive control
        response = self.post(json.dumps(VALID))
        self.assertEqual(response.status_code, 200)
        self.assertIn("model_score", response.get_json())
        self.assertIn("mean", response.get_json()["cross_validation"])

    def test_duplicate_measurements_never_reach_model(self):
        for key in VALID:
            with self.subTest(key=key), mock.patch.object(service.model, "predict") as predict:
                body = '{"' + key + '": 0, ' + json.dumps(VALID)[1:]
                self.assertEqual(self.post(body).status_code, 400)
                predict.assert_not_called()

    def test_artifact_contract_and_published_metrics(self):
        report = json.loads((service.ARTIFACTS.parent / "evaluation.json").read_text())
        self.assertEqual(list(service.model.feature_names_in_), list(VALID))
        self.assertEqual(report["feature_names"], list(VALID))
        self.assertEqual(report, service.metrics)
        result = self.post(json.dumps(VALID)).get_json()
        self.assertEqual(result["model"], report["model_version"])
        self.assertEqual(result["holdout"], report["holdout"])
        self.assertEqual(result["cross_validation"], report["cross_validation"]["random_forest"]["accuracy"])
        counts = result["holdout"]["confusion"]
        self.assertEqual(sum(counts.values()), result["holdout"]["rows"])
        correct = counts["tp"] + counts["tn"]
        self.assertEqual(correct, result["holdout"]["correct"])
        self.assertAlmostEqual(correct / sum(counts.values()), result["holdout"]["accuracy"])
        frame = service.pd.DataFrame([VALID], columns=service.FEATURES)
        scores = service.model.predict_proba(frame)[0]
        self.assertEqual(result["disease_pattern"], bool(service.model.classes_[scores.argmax()]))
        self.assertAlmostEqual(result["model_score"], max(scores))
        self.assertTrue(0.5 <= result["model_score"] <= 1)

    def test_rejects_bad_bodies(self):
        bad = [
            "not json", "[]", "null", "{}",
            json.dumps({**VALID, "extra": 1}),
            json.dumps({k: v for k, v in VALID.items() if k != "chol"}),
            json.dumps({**VALID, "age": "50"}), json.dumps({**VALID, "age": True}),
            json.dumps({**VALID, "age": 50.5}), json.dumps({**VALID, "chol": 0}),
            json.dumps({**VALID, "chol": -5}), json.dumps({**VALID, "chol": 1001}),
            '{"age": NaN, "trestbps": 120, "chol": 200, "thalach": 150, "sex": 1, "cp": 3}',
            '{"age": 50, "trestbps": 1e999, "chol": 200, "thalach": 150, "sex": 1, "cp": 3}',
            # Coded inputs: only the listed integer codes are accepted.
            json.dumps({**VALID, "sex": 2}), json.dumps({**VALID, "sex": True}), json.dumps({**VALID, "sex": 1.0}),
            json.dumps({**VALID, "sex": "1"}), json.dumps({**VALID, "cp": 0}), json.dumps({**VALID, "cp": 5}),
            json.dumps({k: v for k, v in VALID.items() if k != "cp"}),
        ]
        for body in bad:
            with self.subTest(body=body[:40]):
                self.assertEqual(self.post(body).status_code, 400)

    def test_out_of_training_range_is_422(self):
        self.assertEqual(self.post(json.dumps({**VALID, "age": 120})).status_code, 422)

    def test_wrong_content_type_is_400(self):
        self.assertEqual(self.post(json.dumps(VALID), content_type="text/plain").status_code, 400)

    def test_oversized_body_is_json_413(self):
        response = self.post(json.dumps({**VALID, "pad": "x" * 5000}))
        self.assertEqual(response.status_code, 413)
        self.assertTrue(response.is_json)
        self.assertNotIn(b"<", response.data)

    def test_unknown_route_and_method_are_json(self):
        for response, code in ((self.client.get("/nope"), 404), (self.client.get("/api/assessment"), 405)):
            self.assertEqual(response.status_code, code)
            self.assertTrue(response.is_json)
            if code == 405:
                self.assertIn("POST", response.headers.get("Allow", ""))  # framework headers survive the JSON body

    def test_security_headers_on_every_response(self):
        for response in (self.client.get("/api/assessment/health"), self.post("x"), self.client.get("/nope")):
            self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertIn("default-src 'none'", response.headers["Content-Security-Policy"])
            self.assertNotIn("Werkzeug", response.headers["Server"])

    def test_internal_error_leaks_nothing(self):
        previous = service.app.config.get("PROPAGATE_EXCEPTIONS")
        self.addCleanup(service.app.config.__setitem__, "PROPAGATE_EXCEPTIONS", previous)
        service.app.config["PROPAGATE_EXCEPTIONS"] = False
        with mock.patch.object(service.model, "predict", side_effect=RuntimeError("secret /path/to/file")):
            response = self.post(json.dumps(VALID))
        self.assertEqual(response.status_code, 500)
        self.assertNotIn(b"secret", response.data)
        self.assertNotIn(b"Traceback", response.data)

    def test_not_debug(self):
        self.assertFalse(service.app.debug)


if __name__ == "__main__":
    unittest.main()
