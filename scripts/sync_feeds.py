import os,time,json,re,urllib.request,urllib.error,xml.etree.ElementTree as ET
from pathlib import Path
from datetime import datetime,timezone,timedelta
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit,urlencode
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor
CHANNEL="UCZAzKqO5n_NgQMTbzzoE5Fw"
FEEDS={"YouTube":"https://www.youtube.com/feeds/videos.xml?channel_id="+CHANNEL,"note":"https://note.com/hanedayukimasa/rss"}
ATOM="{http://www.w3.org/2005/Atom}"
YT="{http://www.youtube.com/xml/schemas/2015}"
def fetch_once(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"HanedaNewsPortal RSS reader/1.0"}),timeout=25) as r:
        data=r.read(2000001)
        if len(data)>2000000 or urlsplit(r.url).hostname!=urlsplit(url).hostname: raise ValueError("Unexpected feed")
        if b"<!DOCTYPE" in data.upper(): raise ValueError("Unexpected XML")
        return ET.fromstring(data)
def fetch(url):
    for attempt in range(3):
        try:
            return fetch_once(url)
        except urllib.error.HTTPError as e:
            if e.code in (401,403,404,429) or attempt==2:
                raise
        except (OSError,ValueError,ET.ParseError):
            if attempt==2: raise
        time.sleep(5*(attempt+1))

def timestamp(s):
    try:
        d=datetime.fromisoformat(s.replace("Z","+00:00")) if "T" in s else parsedate_to_datetime(s)
        return d.astimezone(timezone.utc).isoformat()
    except (ValueError,TypeError,AttributeError): return None
def date(s):
    t=timestamp(s)
    return datetime.fromisoformat(t).astimezone(timezone(timedelta(hours=9))).date().isoformat() if t else None
def parse(root,media):
    rows=[]
    for item in root.findall(ATOM+"entry") if media=="YouTube" else root.findall("./channel/item"):
        if media=="YouTube":
            ident=item.findtext(YT+"videoId","")
            if item.findtext(YT+"channelId")!=CHANNEL or not re.fullmatch(r"[\w-]{11}",ident,flags=re.ASCII): continue
            url="https://www.youtube.com/watch?v="+ident
            title=item.findtext(ATOM+"title","")
            published=item.findtext(ATOM+"published","");day=date(published)
        else:
            url=item.findtext("link","").strip()
            m=re.fullmatch(r"https://note\.com/hanedayukimasa/n/(n[0-9a-f]+)(?:\?.*)?",url)
            if not m: continue
            ident=m[1];url="https://note.com/hanedayukimasa/n/"+ident
            title=item.findtext("title","");published=item.findtext("pubDate","");day=date(published)
        title=" ".join(title.split())[:500]
        if not title or not day: continue
        if re.search(r"LAN専用|内部業務専用|独自YouTube動画閲覧システム|議会動画.{0,5}字幕検索|192\.168\.\d+\.\d+|localhost|127\.0\.0\.1|/share/",title,re.I): continue
        row=dict(id=ident,media=media,kind="動画" if media=="YouTube" else "記事",title=title,url=url,date=day,publishedAt=timestamp(published),tags=[],topic="未分類")
        if media=="YouTube": row["video"]=ident
        rows.append(row)
    if not rows: raise ValueError("No valid feed entries")
    return rows
class Preview(HTMLParser):
    def __init__(self):
        super().__init__(); self.image=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="meta" and a.get("property")=="og:image":
            u=a.get("content","")
            p=urlsplit(u)
            if p.scheme=="https" and p.hostname in ("assets.st-note.com","note-cdn.imgix.net","d2l930y2yx77uc.cloudfront.net") and not p.username and not p.password:
                self.image=u
def preview(row):
    try:
        with urllib.request.urlopen(urllib.request.Request(row["url"],headers={"User-Agent":"HanedaNewsPortal RSS reader/1.0"}),timeout=10) as r:
            if urlsplit(r.url).hostname!="note.com": return
            p=Preview();p.feed(r.read(1000000).decode("utf-8",errors="replace"))
            if p.image and not urlsplit(p.image).port:
                row["image"]=p.image
                return True
    except Exception: pass
    return False
def classify(row):
    for pattern,topic,tags in [
        ("蒲蒲線|新空港線","新空港線",["交通"]),
        ("[２2]連ポスター","2連ポスター",["選挙","調査報道"]),
        ("個人情報|情報流出|情報漏えい","個人情報管理",["調査報道"]),
        ("コンビニ交付","コンビニ交付",["行政"]),
        ("議会.*AI|陳情文書表","議会・AI",["議会","AI"]),
        ("選挙|候補|街頭演説","選挙・政治活動",["選挙"]),
        ("会見","記者会見",["会見"]),
        ("PL学園","教育・社会",["教育"])]:
        if re.search(pattern,row["title"]):row.update(topic=topic,tags=tags);break
def validate(data, original):
    # Only content entries and per-source status may be changed by this updater.
    for key in set(data)|set(original):
        if key not in ("entries","sync","syncModes") and data.get(key)!=original.get(key):
            raise ValueError("Protected configuration changed")
    seen=set()
    for e in data["entries"]:
        m=e.get("media"); i=e.get("id","")
        expected=("https://www.youtube.com/watch?v="+i if m=="YouTube" and re.fullmatch(r"[A-Za-z0-9_-]{11}",i) else
                  "https://note.com/hanedayukimasa/n/"+i if m=="note" and re.fullmatch(r"n[0-9a-f]+",i) else None)
        if not expected or e.get("url")!=expected or (m,i) in seen:
            raise ValueError("Unapproved or duplicate entry")
        seen.add((m,i))
        if m=="YouTube" and e.get("video")!=i: raise ValueError("Invalid video ID")
        if e.get("image"):
            u=urlsplit(e["image"])
            if u.scheme!="https" or u.hostname not in ("assets.st-note.com","note-cdn.imgix.net","d2l930y2yx77uc.cloudfront.net") or u.username or u.password or u.port:
                raise ValueError("Unapproved image")
        for key in ("title","topic","tags"):
            if re.search(r"LAN専用|内部業務|閲覧システム|字幕検索|https?://|192\\.168\\.|127\\.0\\.0\\.1|localhost|/share/",json.dumps(e.get(key),ensure_ascii=False),re.I):
                raise ValueError("Restricted metadata")
    if any((e["media"],e["id"]) not in seen for e in original["entries"]):
        raise ValueError("Unexpected deletion")


def video_metadata(item):
    snippet=item.get("snippet",{})
    if snippet.get("channelId")!=CHANNEL or item.get("status",{}).get("privacyStatus")!="public":
        return None
    details=item.get("liveStreamingDetails") or {}
    mode=snippet.get("liveBroadcastContent")
    if mode=="live": state="live"
    elif mode=="upcoming": state="upcoming"
    elif details.get("actualEndTime"): state="ended"
    elif details.get("actualStartTime") or details: state="unknown"
    elif mode=="none": state="recorded"
    else: state="unknown"
    if state=="unknown": return None
    result={"state":state,"source":"youtube-data-api"}
    for src,dst in (("actualStartTime","started"),("actualEndTime","ended"),("scheduledStartTime","scheduled")):
        if details.get(src) and timestamp(details[src]): result[dst]=timestamp(details[src])
    duration=item.get("contentDetails",{}).get("duration","")
    m=re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?",duration)
    if m and any(m.groups()):
        result["durationSeconds"]=sum(int(x or 0)*scale for x,scale in zip(m.groups(),(3600,60,1)))
    return result

def refresh_video_metadata(entries):
    key=os.getenv("YOUTUBE_API_KEY")
    if not key:
        print("YouTube video metadata: API key not configured; preserve previous results")
        return
    now=datetime.now(timezone.utc)
    rows=[e for e in entries if e.get("media")=="YouTube"]
    def due(e):
        old=e.get("videoMeta",{})
        if old.get("state") in ("ended","recorded"): return False
        try: return (now-datetime.fromisoformat(old.get("checkedAt",""))).total_seconds()>=600
        except (ValueError,TypeError): return True
    candidates=[e for e in rows if due(e)]
    candidates.sort(key=lambda e:(e.get("videoMeta",{}).get("checkedAt",""),e["id"]))
    candidates=candidates[:50]
    if not candidates: return
    try:
        params=urlencode({"part":"snippet,liveStreamingDetails,status,contentDetails","id":",".join(e["id"] for e in candidates),"key":key})
        with urllib.request.urlopen("https://www.googleapis.com/youtube/v3/videos?"+params,timeout=20) as r:
            payload=json.load(r)
        items={v["id"]:v for v in payload["items"]}
    except Exception as ex:
        print("YouTube metadata request failed:",type(ex).__name__)
        return
    count=0
    for row in candidates:
        meta=video_metadata(items.get(row["id"],{}))
        if meta:
            row["videoMeta"]={**meta,"checkedAt":now.isoformat()}
            count+=1
    print("YouTube metadata checked",len(candidates),"updated",count)

# Optional read-only supplement: the channel's official uploads playlist can
# contain a video before Atom RSS exposes it. No private/unlisted or foreign
# channel item is admitted; never delete previous entries on an API failure.
def youtube_api(resource, key, **params):
    query=urlencode({**params,"key":key})
    with urllib.request.urlopen("https://www.googleapis.com/youtube/v3/"+resource+"?"+query,timeout=15) as r:
        data=json.load(r)
    if not isinstance(data.get("items"),list):
        raise ValueError("Unexpected YouTube API response")
    return data["items"]

def supplement_youtube_uploads(known_ids, now=None):
    key=os.getenv("YOUTUBE_API_KEY")
    if not key or os.getenv("YOUTUBE_UPLOADS_FALLBACK","").lower() not in ("1","true","yes"):
        return []
    now=now or datetime.now(timezone.utc)
    channels=youtube_api("channels",key,part="contentDetails",id=CHANNEL)
    own=next((c for c in channels if c.get("id")==CHANNEL),None)
    uploads=(own or {}).get("contentDetails",{}).get("relatedPlaylists",{}).get("uploads")
    if not isinstance(uploads,str) or not re.fullmatch(r"[A-Za-z0-9_-]+",uploads):
        raise ValueError("Uploads playlist unavailable")
    playlist=youtube_api("playlistItems",key,part="contentDetails",playlistId=uploads,maxResults=50)
    ids=list(dict.fromkeys(v.get("contentDetails",{}).get("videoId","") for v in playlist))
    ids=[i for i in ids if isinstance(i,str) and re.fullmatch(r"[A-Za-z0-9_-]{11}",i) and i not in known_ids][:50]
    if not ids: return []
    items=youtube_api("videos",key,part="snippet,liveStreamingDetails,status,contentDetails",id=",".join(ids))
    rows=[]
    seen=set()
    for item in items:
        ident=item.get("id")
        if ident not in ids or ident in seen: continue
        meta=video_metadata(item)
        if not meta: continue
        snippet=item["snippet"]
        published=timestamp(snippet.get("publishedAt"))
        if not published: continue
        delta=(now-datetime.fromisoformat(published)).total_seconds()
        if not 0<=delta<=7*86400: continue
        raw_title=snippet.get("title")
        if not isinstance(raw_title,str): continue
        title=" ".join(raw_title.split())[:500]
        if not title or re.search(r"LAN専用|内部業務|閲覧システム|字幕検索|https?://|192\.168\.|127\.0\.0\.1|localhost|/share/",title,re.I): continue
        row=dict(id=ident,media="YouTube",kind="動画",title=title,
                 url="https://www.youtube.com/watch?v="+ident,date=date(published),
                 publishedAt=published,tags=[],topic="未分類",video=ident,
                 videoMeta={**meta,"checkedAt":now.isoformat()})
        rows.append(row)
        seen.add(ident)
    return rows

def collect_rows(media,url,known_ids):
    rows=[]; rss_error=None
    try: rows=parse(fetch(url),media)
    except Exception as e: rss_error=e
    if media=="YouTube":
        try:
            extra=supplement_youtube_uploads(set(known_ids)|{e["id"] for e in rows})
            rows+=extra
            if extra: print("YouTube uploads API added",len(extra))
        except Exception as e:
            # Exception text can contain the API-key query, so log type only.
            print("YouTube uploads API supplement failed:",type(e).__name__)
    if rss_error:
        if not rows: raise rss_error
        print(media,"RSS failed; recovered new public uploads via API",type(rss_error).__name__)
    return rows

def main():
    p=Path("content.js");original=p.read_text(encoding="utf-8");baseline=json.loads(original.strip().removeprefix("window.PORTAL_DATA=").removesuffix(";"));data=json.loads(json.dumps(baseline))
    existing={(e["media"],e["id"]):e for e in data["entries"]}
    ok=0
    status=data.setdefault('sync',{})
    modes=data.setdefault('syncModes',{})
    for media,url in FEEDS.items():
        try: rows=collect_rows(media,url,{ident for m,ident in existing if m==media})
        except Exception as e: print(media,"FAILED",type(e).__name__);continue
        ok+=1
        status[media]=datetime.now(timezone.utc).isoformat()
        modes[media]='automatic' if os.getenv('GITHUB_EVENT_NAME')=='schedule' else 'manual'
        for row in rows:
            key=(media,row["id"])
            if key in existing: existing[key].update({k:row[k] for k in ("title","url","date","publishedAt")})
            else: classify(row);existing[key]=row
        print(media,"valid entries",len(rows))
    if not ok: raise SystemExit("No feed succeeded; existing content preserved")
    data["entries"]=list(existing.values())
    # Revalidate existing note previews as well as missing images.
    # Refresh oldest checks first; failed requests preserve the existing image.
    candidates=[e for e in data["entries"] if e["media"]=="note"]
    candidates.sort(key=lambda e:(e.get("imageCheckedAt",""),e.get("id","")))
    due=[e for e in candidates if not e.get("imageCheckedAt") or (datetime.now(timezone.utc)-datetime.fromisoformat(e["imageCheckedAt"])).total_seconds()>=86400][:30]
    before={e["id"]:e.get("image") for e in due}
    with ThreadPoolExecutor(max_workers=3) as pool: results=list(pool.map(preview,due))
    checked=0; changed=0
    for row,success in zip(due,results):
        if success:
            row["imageCheckedAt"]=datetime.now(timezone.utc).isoformat()
            checked+=1
            changed+=int(before[row["id"]]!=row.get("image"))
    print("note preview refresh attempted",len(due),"succeeded",checked,"changed",changed,"failed",len(due)-checked)
    refresh_video_metadata(data['entries'])
    validate(data,baseline)
    print('Validated entries',len(data['entries']))
    if data!=baseline:
        tmp=p.with_suffix(".tmp");tmp.write_text("window.PORTAL_DATA="+json.dumps(data,ensure_ascii=False,indent=2)+";\n",encoding="utf-8");tmp.replace(p)
if __name__=="__main__": main()
