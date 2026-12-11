import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from verify import approved_stack, main, verify_queue_history


class StackCandidateTests(unittest.TestCase):
    def setUp(self):
        self.landing = "a" * 40
        self.heads = ["b" * 40, "c" * 40, "d" * 40, "e" * 40]
        self.queue = ["1" * 40, "2" * 40, "3" * 40, "4" * 40]
        self.graph = {}
        for index, head in enumerate(self.heads):
            self.graph[head] = [self.heads[index - 1] if index else self.landing]
            prior = self.queue[index - 1] if index else self.landing
            self.graph[self.queue[index]] = [prior, head]

    def test_exact_four_layer_history(self):
        with patch("verify.parents", side_effect=self.graph.__getitem__):
            landing, expected_heads = approved_stack(self.heads[-1], 4)
            self.assertEqual(landing, self.landing)
            verify_queue_history(self.queue[-1], landing, expected_heads)

    def test_excludes_prefix(self):
        with patch("verify.parents", side_effect=self.graph.__getitem__):
            with self.assertRaisesRegex(ValueError, "exact approved PR heads"):
                verify_queue_history(self.queue[1], self.landing, self.heads[::-1])

    def test_excludes_other_landing_history(self):
        self.graph[self.queue[0]][0] = "f" * 40
        with patch("verify.parents", side_effect=self.graph.__getitem__):
            with self.assertRaisesRegex(ValueError, "approved landing SHA"):
                verify_queue_history(self.queue[-1], self.landing, self.heads[::-1])

    def test_action_requires_full_checkout(self):
        with tempfile.TemporaryDirectory() as directory:
            event = Path(directory) / "event.json"
            event.write_text('{"action":"checks_requested"}', encoding="utf-8")
            environment = {
                "GITHUB_EVENT_NAME": "merge_group",
                "GITHUB_EVENT_PATH": str(event),
            }
            with patch.dict(os.environ, environment):
                with patch("verify.git", return_value="true"):
                    with self.assertRaisesRegex(ValueError, "fetch-depth 0"):
                        main()

    def test_refuses_ambiguous_anchor(self):
        self.graph[self.heads[2]].append("f" * 40)
        with patch("verify.parents", side_effect=self.graph.__getitem__):
            with self.assertRaisesRegex(ValueError, "linear commit per layer"):
                approved_stack(self.heads[-1], 4)


if __name__ == "__main__":
    unittest.main()
