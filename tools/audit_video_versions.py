#!/usr/bin/env python3
"""Read-only YouTube uploads inventory and conservative duplicate candidate audit."""
import argparse, json, os, re, unicodedata, urllib.request, urllib.parse, difflib
from pathlib import Path
from itertools import combinations

CHANNEL="UCZAzKqO5n_NgQMTbzzoE5Fw"
MARK=re.compile(r"(?:ライブ配信(?:中)?|ライブ版|生配信|生中継|live(?:stream)?|速報版|暫定版|先行公開版|(?:480p|720p|1080p|1440p|2160p|4k|fhd|uhd|hd)(?:画質)?(?:版)?|高画質版|低画質版|編集済み版|編集版|完全版|完成版|ai字幕入り版|字幕入り版|訂正版|修正版|録画版)",re.I)
DATE=re.compile(r"(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日")
PART=re.compile(r"ダイジェスト|切り抜き|ショート|shorts|別視点|前編|後編|予告",re.I)
def parse(e):
    t=unicodedata.normalize("NFKC",e["title"])
    ds=DATE.findall(t)
    core=re.sub(r"[\s\W_]+","",DATE.sub("",MARK.sub("",t)).replace("定例記者会見","定例会見")).lower()
    return core,ds,MARK.findall(t),bool(PART.search(t))
def audit(rows):
    videos=[e for e in rows if e.get("media","YouTube")=="YouTube"]
    parsed=[parse(e) for e in videos]
    result=[]
    for (i,a),(j,b) in combinations(enumerate(videos),2):
        x,dx,mx,px=parsed[i]; y,dy,my,py=parsed[j]
        if min(len(x),len(y))<12 or px or py: continue
        if dx and dy and not any(int(m)==int(n) and int(d)==int(f) and (not yr or not ys or yr==ys) for yr,m,d in dx for ys,n,f in dy): continue
        s=difflib.SequenceMatcher(None,x,y,autojunk=False).ratio()
        if s<.85: continue
        if not (mx or my or a.get("kind")=="ライブ" or b.get("kind")=="ライブ" or s==1): continue
        result.append(dict(a=a["id"],b=b["id"],titles=[a["title"],b["title"]],similarity=round(s,4),dates=[dx,dy],markers=[mx,my],status="review"))
    return sorted(result,key=lambda r:-r["similarity"])
def inventory():
    key=os.environ["YOUTUBE_API_KEY"]
    def get(resource,**params):
        url="https://www.googleapis.com/youtube/v3/"+resource+"?"+urllib.parse.urlencode(dict(params,key=key))
        try:
            with urllib.request.urlopen(url,timeout=30) as r: return json.load(r)
        except Exception as exc:
            raise RuntimeError("YouTube API request failed: "+type(exc).__name__) from None
    ch=get("channels",part="contentDetails",id=CHANNEL)["items"][0]
    playlist=ch["contentDetails"]["relatedPlaylists"]["uploads"]
    ids=[]; token=None; seen=set()
    while True:
        params=dict(part="contentDetails",playlistId=playlist,maxResults=50)
        if token: params["pageToken"]=token
        page=get("playlistItems",**params)
        ids.extend(x["contentDetails"]["videoId"] for x in page["items"])
        token=page.get("nextPageToken")
        if not token: break
        if token in seen: raise RuntimeError("pagination loop")
        seen.add(token)
    rows=[]
    for i in range(0,len(ids),50):
        for v in get("videos",part="snippet,contentDetails,status,liveStreamingDetails",id=",".join(ids[i:i+50]))["items"]:
            if v["status"]["privacyStatus"]!="public": continue
            s=v["snippet"]
            rows.append(dict(id=v["id"],media="YouTube",title=s["title"],publishedAt=s["publishedAt"],description=s["description"],duration=v["contentDetails"]["duration"],definition=v["contentDetails"]["definition"],live=v.get("liveStreamingDetails",{})))
    return rows
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--snapshot",type=Path)
    p.add_argument("--output",type=Path,required=True)
    args=p.parse_args()
    if args.snapshot:
        raw=args.snapshot.read_text(encoding="utf-8").strip()
        if raw.startswith("window.PORTAL_DATA="): raw=raw[len("window.PORTAL_DATA="):].rstrip(";")
        obj=json.loads(raw); rows=obj["entries"] if isinstance(obj,dict) else obj
    else: rows=inventory()
    videos=[e for e in rows if e.get("media","YouTube")=="YouTube"]
    report=dict(scope="snapshot" if args.snapshot else "public uploads returned by API",video_count=len(videos),candidates=audit(videos))
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(dict(video_count=len(videos),candidate_count=len(report["candidates"]))))
if __name__=="__main__": main()
