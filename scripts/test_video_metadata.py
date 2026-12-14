import unittest
from sync_feeds import video_metadata,CHANNEL
class MetaTest(unittest.TestCase):
    def item(self,mode,details=None):
        x={"snippet":{"channelId":CHANNEL,"liveBroadcastContent":mode},"status":{"privacyStatus":"public"},"contentDetails":{"duration":"PT1H2M3S"}}
        if details is not None:x["liveStreamingDetails"]=details
        return x
    def test_recording(self):
        self.assertEqual(video_metadata(self.item("none"))["state"],"recorded")
    def test_archive(self):
        x=video_metadata(self.item("none",{"actualEndTime":"2026-12-01T12:00:00Z"}))
        self.assertEqual(x["state"],"ended")
        self.assertEqual(x["durationSeconds"],3723)
    def test_active(self):
        self.assertEqual(video_metadata(self.item("live"))["state"],"live")
        self.assertEqual(video_metadata(self.item("upcoming"))["state"],"upcoming")
    def test_incomplete(self):
        self.assertIsNone(video_metadata(self.item("none",{"actualStartTime":"2026-12-01T12:00:00Z"})))
    def test_nonpublic(self):
        x=self.item("none");x["status"]["privacyStatus"]="private"
        self.assertIsNone(video_metadata(x))
if __name__=="__main__":unittest.main()
