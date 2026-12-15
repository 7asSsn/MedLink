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

    def test_valid_request_still_works(self):  # positive control
        response = self.post(json.dumps(VALID))
        self.assertEqual(response.status_code, 200)
        self.assertIn("model_score", response.get_json())
        self.assertIn("mean", response.get_json()["cross_validation"])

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
