import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import release


class ReleaseTest(unittest.TestCase):
    def test_wrong_file_rejected_before_loading(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'artifacts').mkdir()
            (root / 'artifacts/random-forest.joblib').write_bytes(b'wrong')
            with patch.object(release, 'ROOT', root), self.assertRaisesRegex(RuntimeError, 'random-forest'):
                release.create_app()
