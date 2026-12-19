"""Isolated synthetic training-output tests. No downloads or real model writes."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import bootstrap


class EvaluationSync(unittest.TestCase):
    def test_only_roundoff_can_be_normalized(self):
        for delta in (1e-16, 0.01):
            with self.subTest(delta=delta), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                report = root / 'evaluation.json'
                artifacts = root / 'artifacts'
                artifacts.mkdir()
                original = json.dumps(dict(holdout=dict(rows=2, correct=1, confusion={}), score=0.5))
                report.write_text(original)

                def run(*args, **kwargs):
                    rebuilt = json.dumps(dict(json.loads(original), score=0.5 + delta))
                    report.write_text(rebuilt)
                    (artifacts / 'metrics.json').write_text(rebuilt)

                with patch.object(bootstrap, 'ROOT', root), patch.object(bootstrap, 'problems', return_value=[]), \
                        patch.object(bootstrap.subprocess, 'run', run):
                    if delta > 1e-12:
                        with self.assertRaises(SystemExit):
                            bootstrap.train()
                        self.assertFalse((artifacts / 'metrics.json').exists())
                    else:
                        bootstrap.train()
                        self.assertEqual((artifacts / 'metrics.json').read_text(), original)
                self.assertEqual(report.read_text(), original)
