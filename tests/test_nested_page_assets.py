"""Nested standalone pages must resolve their own assets before shared root assets."""
import importlib.util
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('validate',ROOT/'scripts/validate.py')
validator=importlib.util.module_from_spec(spec);spec.loader.exec_module(validator)
class NestedPageAssets(unittest.TestCase):
 def test_chat_portrait_resolves_inside_chat(self):
  target,_=validator.public_target('assets/swamiji.webp',ROOT/'src/ask-swamiji/index.html',ROOT/'src',True)
  self.assertEqual(target,ROOT/'src/ask-swamiji/assets/swamiji.webp');self.assertTrue(target.is_file())
 def test_existing_root_portrait_remains_shared(self):
  target,_=validator.public_target('assets/media/his-holiness/portrait-and-journey/foundation-5.webp',ROOT/'src/index.html',ROOT/'src',True)
  self.assertTrue(target.is_relative_to(ROOT/'assets'));self.assertTrue(target.is_file())
