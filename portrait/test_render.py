import json
import unittest
from pathlib import Path
from unittest.mock import patch

import render

class TestCuts(unittest.TestCase):
    def test_replay_panes_share_timecode(self):
        class Draw:
            def __getattr__(self, name):
                return lambda *args, **kwargs: None
        def pane(source, width, height, start, duration):
            yield from range(start*24, (start+duration)*24)

        with patch.object(render,'pane',side_effect=pane) as panes, \
             patch.object(render,'label'),patch.object(render,'vignette'), \
             patch.object(render.Image,'new',return_value=Draw()), \
             patch.object(render.ImageDraw,'Draw',return_value=Draw()):
            self.assertEqual(sum(1 for _ in render.replay(Path('.'))),384)
            args=[c.args for c in panes.call_args_list]
            self.assertEqual(len(args),14)
            self.assertEqual([a[3:] for a in args[::2]],[a[3:] for a in args[1::2]])
            self.assertEqual(max(a[3]+a[4] for a in args),22)

    def test_script(self):
        previous=0
        for start,end,*_ in render.SCRIPT:
            self.assertLessEqual(previous,start)
            self.assertLess(start,end)
            previous=end
        self.assertLessEqual(previous,24)

    def test_study(self):
        study=json.loads(Path(__file__).with_name('switchyard.json').read_text())
        self.assertEqual(len(study['changes']),17)
        frames=[i for group in study['study_frames'].values() for i in group]
        self.assertEqual((len(frames),len(set(frames))),(12,12))
        self.assertEqual(study['changes']['mirror'],dict(before=.25,after=.5))

    def test_does_not_replace_an_export(self):
        with self.assertRaises(FileExistsError):
            render.render(Path(__file__),None,[],0)
