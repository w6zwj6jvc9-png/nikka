"""投稿前チェックが、不完全な記事や誤った公開順を検出することを確認する。"""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import publish

class Publishing(unittest.TestCase):
    def setUp(self):
        self.daily, self.weekly, self.plan = publish.load()

    def rejected(self):
        with self.assertRaises(ValueError):
            publish.validate(self.daily, self.weekly, self.plan)

    def test_live(self):
        publish.validate(self.daily, self.weekly, self.plan)
        publish.version(False)

    def test_invalid_credits(self):
        self.daily['07']['chapters'][1]['images'][0]['license'] = ''
        self.rejected()

    def test_missing_image(self):
        self.daily['07']['photo'] = 'nonexistent'
        self.rejected()

    def test_duplicate(self):
        self.daily['07']['latin'] = self.daily['01']['latin']
        self.rejected()

    def test_input(self):
        self.daily['07']['name'] = '<invalid>'
        self.rejected()

    def test_unsafe_link(self):
        self.daily['07']['sources'][0][1] = 'data:text/plain,abc'
        self.rejected()

    def test_unreleased(self):
        self.weekly['01']['fruits'] = ['01', self.plan['order'][6]]
        self.rejected()

    def test_weekly(self):
        plan = self.plan['weekly']
        self.assertEqual([publish.weekly_offset(plan,i) for i in range(4)], [6,10,17,24])
        self.weekly['9999'] = copy.deepcopy(self.weekly['01'])
        plan['order'].append('9999')
        publish.validate(self.daily, self.weekly, self.plan)

if __name__ == '__main__':
    unittest.main()
