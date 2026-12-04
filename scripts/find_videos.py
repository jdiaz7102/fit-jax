"""Find short YouTube exercise demos and verify they resolve AND allow embedding (oEmbed 200).
Writes research/videos.json. Nothing is invented: every ID comes from a live YouTube result and is re-verified."""
import json, re, sys, time, urllib.parse, urllib.request
EX = {
 "Incline Treadmill Walk": ["incline", "treadmill"],
 "Row Machine": ["row"],
 "Ski Machine": ["ski"],
 "Barbell Hip Thrust": ["hip thrust"],
 "Bulgarian Split Squat": ["bulgarian"],
 "Leg Press": ["leg press"],
 "Walking Lunges": ["lunge"],
 "Leg Extension": ["leg extension"],
 "Cable Glute Kickback": ["kickback"],
 "Hip Abductor Machine": ["abduct"],
 "Hanging Knee Raise": ["knee raise"],
 "Reverse Crunch": ["reverse crunch"],
 "Dead Bug": ["dead bug"],
 "Lat Pulldown": ["pulldown", "pull down"],
 "Neutral Grip Seated Cable Row": ["row"],
 "Single Arm Dumbbell Row": ["row"],
 "Rear Delt Fly": ["rear delt"],
 "Face Pull": ["face pull"],
 "Straight Arm Pulldown": ["straight arm"],
 "Dumbbell Shoulder Press": ["shoulder press"],
 "Dumbbell Lateral Raise": ["lateral raise"],
 "Pallof Press": ["pallof"],
 "Cable Woodchopper": ["wood"],
 "Side Plank": ["side plank"],
 "Hanging Leg Raise": ["leg raise"],
 "Cable Crunch": ["cable crunch"],
 "Russian Twist": ["russian twist"],
 "Plank": ["plank"],
 "Stomach Vacuum": ["vacuum"],
 "Romanian Deadlift": ["romanian", "rdl"],
 "Lying Hamstring Curl": ["curl"],
 "Dumbbell Step Up": ["step up", "step-up"],
 "Cable Hip Abduction": ["abduction"],
 "Glute Bridge Pulses": ["bridge"],
 "Seated Calf Raise": ["calf raise"],
 "Incline Dumbbell Press": ["incline"],
 "Cable Chest Fly": ["fly"],
 "Cable Lateral Raise": ["lateral raise"],
 "Lean Away Lateral Raise": ["lean"],
 "Rope Tricep Pushdown": ["pushdown", "push down"],
 "Overhead Cable Tricep Extension": ["overhead"],
 "Dumbbell Bicep Curl": ["curl"],
 "Plank Shoulder Taps": ["shoulder tap"],
}
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept-Language": "en-US,en;q=0.9"}
def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status, r.read().decode("utf-8", "replace")
def secs(t):
    p = [int(x) for x in t.split(":")]; s = 0
    for x in p: s = s*60+x
    return s
def search(q):
    _, html = get("https://www.youtube.com/results?search_query=" + urllib.parse.quote(q))
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", html)
    if not m: return []
    data = json.loads(m.group(1)); out = []
    def walk(o):
        if isinstance(o, dict):
            if "videoRenderer" in o:
                v = o["videoRenderer"]
                try:
                    out.append({"id": v["videoId"], "title": "".join(r["text"] for r in v["title"]["runs"]),
                                "channel": v.get("ownerText", {}).get("runs", [{}])[0].get("text", ""),
                                "length": v.get("lengthText", {}).get("simpleText", "")})
                except Exception: pass
            for x in o.values(): walk(x)
        elif isinstance(o, list):
            for x in o: walk(x)
    walk(data); return out
res = {}
for name, keys in EX.items():
    pick = None
    try:
        for v in search(f"how to {name} exercise proper form"):
            if not v["length"] or secs(v["length"]) > 240 or secs(v["length"]) < 15: continue
            if not any(k in v["title"].lower() for k in keys): continue
            try:
                st, body = get("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote("https://www.youtube.com/watch?v=" + v["id"]))
            except Exception as e:
                continue  # 401 = embedding disabled, 404 = gone
            if st == 200:
                o = json.loads(body); v["oembed_title"] = o.get("title"); v["oembed_author"] = o.get("author_name")
                pick = v; break
    except Exception as e:
        print(name, "ERR", e, file=sys.stderr)
    res[name] = pick
    print(name, "->", pick and (pick["id"], pick["length"], pick["channel"], pick["title"][:60]), flush=True)
    time.sleep(1.0)
json.dump({"checked_at": time.strftime("%Y-%m-%d %H:%M %Z"), "videos": res}, open("research/videos.json", "w"), indent=1)
