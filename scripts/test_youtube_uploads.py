import json,os,unittest
from pathlib import Path
from unittest.mock import patch
from datetime import datetime,timezone
import sync_feeds as m
FIXTURE=json.loads((Path(__file__).parent/"fixtures/video-versions-20261216.json").read_text(encoding="utf-8"))
HQ=next(e for e in FIXTURE if e["id"]=="vlR2bOSN3xw")
LOW=next(e for e in FIXTURE if e["id"]=="1j6kcI9gfjg")
NOW=datetime(2026,12,16,8,tzinfo=timezone.utc)
def item(row, **status):
    return {"id":row["id"],"snippet":{"title":row["title"],"publishedAt":row["publishedAt"],"channelId":m.CHANNEL,"liveBroadcastContent":"none"},"status":{"privacyStatus":"public",**status},"contentDetails":{"duration":"PT22M11S"}}
def with_id(row,i): return {**row,"id":i}
class UploadTests(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ,{"YOUTUBE_API_KEY":"test-only-not-real","YOUTUBE_UPLOADS_FALLBACK":"true"})
        self.env.start(); self.addCleanup(self.env.stop)
    def fake(self,items):
        def api(resource,key,**params):
            if resource=="channels": return [{"id":m.CHANNEL,"contentDetails":{"relatedPlaylists":{"uploads":"UU_TEST"}}}]
            if resource=="playlistItems": return [{"contentDetails":{"videoId":v["id"]}} for v in items]
            if resource=="videos": return items
            raise AssertionError(resource)
        return api
    def test_late_rss_item(self):
        with patch.object(m,"youtube_api",side_effect=self.fake([item(LOW),item(HQ)])):
            rows=m.supplement_youtube_uploads({LOW["id"]},NOW)
        self.assertEqual([x["id"] for x in rows],[HQ["id"]])
        self.assertEqual(rows[0]["videoMeta"]["durationSeconds"],1331)
        self.assertEqual(rows[0]["url"],HQ["url"])
        self.assertEqual(rows[0]["date"],HQ["date"])
        for e in rows: m.classify(e)
        m.validate({"entries":rows},{"entries":[]})
    def test_nonpublic_and_other_channel(self):
        values=[item(HQ,privacyStatus="private"),item(with_id(HQ,"aaaaaaaaaaa"),privacyStatus="unlisted"),item(with_id(HQ,"bbbbbbbbbbb")),item(with_id(HQ,"ccccccccccc"))]
        values[2]["snippet"]["channelId"]="UC-other"
        values[3]["snippet"]["title"]="LAN専用"
        with patch.object(m,"youtube_api",side_effect=self.fake(values)):
            self.assertEqual(m.supplement_youtube_uploads(set(),NOW),[])
    def test_stale_or_future_upload(self):
        values=[item({**HQ,"publishedAt":"2026-11-01T00:00:00Z"}),item({**HQ,"id":"bbbbbbbbbbb","publishedAt":"2026-12-17T00:00:00Z"})]
        with patch.object(m,"youtube_api",side_effect=self.fake(values)):
            self.assertEqual(m.supplement_youtube_uploads(set(),NOW),[])
    def test_dedup_and_known(self):
        with patch.object(m,"youtube_api",side_effect=self.fake([item(HQ),item(HQ),item(LOW)])):
            self.assertEqual([r["id"] for r in m.supplement_youtube_uploads({LOW["id"]},NOW)],[HQ["id"]])
    def test_disabled(self):
        with patch.dict(os.environ,{"YOUTUBE_UPLOADS_FALLBACK":""}),patch.object(m,"youtube_api") as api:
            self.assertEqual(m.supplement_youtube_uploads(set(),NOW),[])
            api.assert_not_called()
    def test_api_failure_keeps_rss(self):
        with patch.object(m,"fetch"),patch.object(m,"parse",return_value=[LOW]),patch.object(m,"supplement_youtube_uploads",side_effect=OSError):
            self.assertEqual(m.collect_rows("YouTube","mock",set()),[LOW])
    def test_rss_failure_recovers_public_item(self):
        with patch.object(m,"fetch",side_effect=OSError),patch.object(m,"supplement_youtube_uploads",return_value=[HQ]):
            self.assertEqual(m.collect_rows("YouTube","mock",{LOW["id"]}),[HQ])
    def test_both_fail(self):
        with patch.object(m,"fetch",side_effect=OSError),patch.object(m,"supplement_youtube_uploads",side_effect=OSError):
            with self.assertRaises(OSError): m.collect_rows("YouTube","mock",set())
if __name__=="__main__": unittest.main()
