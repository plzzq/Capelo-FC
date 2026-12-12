"""
Gera manifesto de jogadores com URLs diretas da API-Football.
Nao baixa as imagens — usa as URLs direto no app.
"""
import os, json, time, urllib.request

API_KEY = os.environ.get("API_FOOTBALL_KEY", "7796a8258a3e114d1538d2ac6107c445")
HEADERS = {"x-apisports-key": API_KEY}
BASE    = "https://v3.football.api-sports.io"
LEAGUE  = 71
SEASON  = 2024

import pathlib
ROOT = pathlib.Path(__file__).parent.parent

def get(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read())

print("Buscando times...")
data  = get(f"{BASE}/teams?league={LEAGUE}&season={SEASON}")
teams = data.get("response", [])
print(f"  {len(teams)} times")

clubs_map = []
for item in teams:
    t = item["team"]
    clubs_map.append({
        "external_id": str(t["id"]),
        "name": t["name"],
        "logo_url": t.get("logo", ""),
    })

(ROOT / "public").mkdir(exist_ok=True)
(ROOT / "public" / "manifest-clubes.json").write_text(
    json.dumps(clubs_map, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(f"Clubes salvos em public/manifest-clubes.json")

# Buscar jogadores
manifest = []
req_count = 1

for club in clubs_map:
    if req_count >= 90:
        print("Limite proximo, parando.")
        break
    tid  = club["external_id"]
    name = club["name"]
    print(f"  {name}...")
    try:
        data = get(f"{BASE}/players/squads?team={tid}")
        req_count += 1
        squads = data.get("response", [])
        players = squads[0].get("players", []) if squads else []
        for p in players:
            manifest.append({
                "external_id": str(p["id"]),
                "name": p["name"],
                "photo_url": p.get("photo", ""),
                "team": name,
                "team_external_id": tid,
                "position": p.get("position", ""),
            })
        print(f"    {len(players)} jogadores")
        time.sleep(7)
    except Exception as e:
        print(f"    ERRO: {e}")
        time.sleep(7)

(ROOT / "public" / "manifest-jogadores.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(f"\nPronto! {len(manifest)} jogadores | {req_count} requisicoes usadas")
