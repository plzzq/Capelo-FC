"""
Baixa fotos dos jogadores do Brasileirao Serie A via API-Football.
Salva em public/images/players/<external_id>.jpg
e logos dos clubes em public/images/clubs/<slug>.png
"""
import os, json, time, pathlib, urllib.request, urllib.error

API_KEY = os.environ.get("API_FOOTBALL_KEY", "7796a8258a3e114d1538d2ac6107c445")
HEADERS = {"x-apisports-key": API_KEY}
BASE = "https://v3.football.api-sports.io"
LEAGUE = 71   # Brasileirao Serie A
SEASON = 2024 # 2024 e a ultima temporada disponivel na API

ROOT = pathlib.Path(__file__).parent.parent
PLAYERS_DIR = ROOT / "public" / "images" / "players"
CLUBS_DIR   = ROOT / "public" / "images" / "clubs"
PLAYERS_DIR.mkdir(parents=True, exist_ok=True)
CLUBS_DIR.mkdir(parents=True, exist_ok=True)

def get(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read())

def download(url, path):
    if path.exists():
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as r:
            path.write_bytes(r.read())
        return True
    except Exception as e:
        print(f"  ERRO download {url}: {e}")
        return False

# 1. Buscar times
print("Buscando times do Brasileirao...")
data = get(f"{BASE}/teams?league={LEAGUE}&season={SEASON}")
teams = data.get("response", [])
print(f"  {len(teams)} times encontrados")

requests_used = 1
manifest = []

for item in teams:
    team = item["team"]
    tid  = team["id"]
    name = team["name"]
    logo = team.get("logo", "")
    slug = name.lower().replace(" ", "-").replace("ã","a").replace("é","e").replace("ê","e").replace("ó","o").replace("ú","u").replace("á","a").replace("í","i")

    # Baixar logo do clube
    if logo:
        dest = CLUBS_DIR / f"{slug}.png"
        if download(logo, dest):
            print(f"  Logo: {name} -> {dest.name}")

    time.sleep(0.3)

# 2. Buscar jogadores por time
print("\nBuscando jogadores...")
for item in teams:
    team = item["team"]
    tid  = team["id"]
    name = team["name"]

    if requests_used >= 90:
        print(f"Limite de requisicoes proximo ({requests_used}/100). Parando.")
        break

    print(f"  {name}...")
    try:
        data = get(f"{BASE}/players/squads?team={tid}")
        requests_used += 1
        players = data.get("response", [])
        if players:
            players = players[0].get("players", [])

        for p in players:
            pid   = p.get("id")
            photo = p.get("photo", "")
            pname = p.get("name", "")
            if photo and pid:
                dest = PLAYERS_DIR / f"{pid}.jpg"
                if download(photo, dest):
                    manifest.append({"id": pid, "name": pname, "team": name, "photo_file": str(dest.relative_to(ROOT / "public"))})

        time.sleep(7)  # respeitar limite de 10 req/min no plano free
    except Exception as e:
        print(f"    ERRO: {e}")

# 3. Salvar manifesto
manifest_path = ROOT / "public" / "manifest-jogadores.json"
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
print(f"\nPronto! {len(manifest)} jogadores salvos.")
print(f"Requisicoes usadas: {requests_used}/100")
print(f"Manifesto: {manifest_path}")
