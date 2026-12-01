import os,json,re,urllib.request
from urllib.parse import urlencode
from datetime import datetime,timezone
from pathlib import Path
from sync_feeds import CHANNEL,date
P=Path("live-status.json")
def api(resource,**params):
    params["key"]=os.environ["YOUTUBE_API_KEY"]
    with urllib.request.urlopen("https://www.googleapis.com/youtube/v3/"+resource+"?"+urlencode(params),timeout=20) as r:
        return json.load(r)["items"]
def stamp(): return datetime.now(timezone.utc).isoformat()
def main():
    if not os.environ.get("YOUTUBE_API_KEY"):
        print("YouTube API key not configured")
        return
    old=json.loads(P.read_text()) if P.exists() else {}
    ids={v["id"] for v in old.get("broadcasts",[]) if v.get("state") in ("live","upcoming")}
    data=json.loads(Path("content.js").read_text().strip().removeprefix("window.PORTAL_DATA=").removesuffix(";"))
    ids.update(e["id"] for e in sorted(data["entries"],key=lambda e:e.get("date") or "",reverse=True) if e["media"]=="YouTube")
    recent=list(dict.fromkeys(e["id"] for e in sorted(data["entries"],key=lambda e:e.get("date") or "",reverse=True) if e["media"]=="YouTube"))[:35]
    ids=set(recent)|{v["id"] for v in old.get("broadcasts",[]) if v.get("state") in ("live","upcoming")}
    last=old.get("discovered_at","")
    now=datetime.now(timezone.utc)
    discover=not last or (now-datetime.fromisoformat(last)).total_seconds()>=3600
    if discover:
        for state in ("live","upcoming"):
            rows=api("search",part="id",channelId=CHANNEL,type="video",eventType=state,maxResults=50)
            ids.update(x["id"]["videoId"] for x in rows)
        last=stamp()
    ids=sorted(x for x in ids if re.fullmatch(r"[A-Za-z0-9_-]{11}",x))
    out=[]
    for i in range(0,len(ids),50):
        for v in api("videos",part="snippet,liveStreamingDetails,status",id=",".join(ids[i:i+50])):
            s=v["snippet"]; d=v.get("liveStreamingDetails")
            if s.get("channelId")!=CHANNEL or v.get("status",{}).get("privacyStatus")!="public" or not d: continue
            title=" ".join(s.get("title","").split())[:500]
            if not title or re.search(r"LAN専用|内部業務専用|独自YouTube動画閲覧システム|議会動画.{0,5}字幕検索|192\\.168\\.|localhost|127\\.0\\.0\\.1|/share/",title,re.I): continue
            state="ended" if d.get("actualEndTime") else "live" if d.get("actualStartTime") and s.get("liveBroadcastContent")=="live" else "upcoming" if s.get("liveBroadcastContent")=="upcoming" else "unknown"
            if state=="unknown":continue
            out.append(dict(id=v["id"],title=title,state=state,scheduled=d.get("scheduledStartTime"),started=d.get("actualStartTime"),ended=d.get("actualEndTime"),date=date(s.get("publishedAt",""))))
    P.write_text(json.dumps(dict(checked_at=stamp(),discovered_at=last,broadcasts=out),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
if __name__=="__main__":
    try:main()
    except Exception as e:
        print("Live check failed:",type(e).__name__)
        raise SystemExit(1)
