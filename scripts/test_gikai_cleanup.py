import json
import tempfile
import unittest
from pathlib import Path
from gikai_cleanup import cleanup, HOLD


class TestCleanup(unittest.TestCase):
    def test_cleanup(self):
        with tempfile.TemporaryDirectory() as root:
            root = Path(root)
            scan = root / 'scan'
            scan.mkdir()
            lines = []
            for i, flag in enumerate([None, 'held', 'link', 'digest', 'supplements', *HOLD]):
                code = str(11000+i)
                flags = dict.fromkeys(HOLD, 0)
                if flag in HOLD:
                    flags[flag] = 1
                outcome = 'held' if flag == 'held' else 'updated'
                lines.append(f'COUNCIL {code} {outcome} '+json.dumps(flags))
                path = scan/(code+'.json')
                if flag == 'link':
                    path.symlink_to(root/'report')
                    continue
                page = dict(url='https://example.org/', digest='' if flag=='digest' else 'a'*64,
                            text='private'*100)
                path.write_text(json.dumps(dict(code=code, checked='2027-01-01',pages=[page],
                                                supplements=flag=='supplements')))
            (root/'report').write_text('\n'.join(lines))
            before = {p:p.read_bytes() for p in scan.iterdir()}
            self.assertEqual(cleanup(root)[0], 1)
            self.assertEqual(cleanup(root)[0], 0)
            for p,v in before.items():
                if p.stem=='11000':
                    self.assertNotIn(b'private', p.read_bytes())
                    self.assertEqual(json.loads(p.read_bytes())['sources'][0]['digest'],'a'*64)
                else:
                    self.assertEqual(p.read_bytes(), v)
