"""Saca los graves de cada canción y los guarda en public/bass.js (30 valores por segundo, de 0 a 9).

Uso: python tools/bass.py <id de YouTube>=<archivo de audio> [...]
Hace falta ffmpeg. Las canciones que ya estaban en bass.js y no se pasan se conservan.
"""
import array, json, pathlib, subprocess, sys

FPS, RATE = 30, 1200
OUT = pathlib.Path(__file__).parent.parent / "public" / "bass.js"


def bass(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-map", "0:a", "-ac", "1",
         "-af", "lowpass=f=150,lowpass=f=150", "-ar", str(RATE), "-f", "s16le", "-"],
        check=True, capture_output=True).stdout
    s = array.array("h", raw[:len(raw) // 2 * 2])
    n = RATE // FPS
    v = [(sum(x * x for x in s[i:i + n]) / n) ** .5 for i in range(0, len(s) - n + 1, n)]
    top = sorted(v)[int(len(v) * .98)]
    out = []
    for i, x in enumerate(v):
        near = sorted(v[max(0, i - 2 * FPS):i + 2 * FPS])     # 4 segundos alrededor
        low, high = near[len(near) // 5], near[len(near) * 19 // 20]
        out.append(min(9, max(0, round(9 * (x - low) / max(high - low, top * .12)))))
    return "".join(map(str, out))


songs = {}
if OUT.exists():
    t = OUT.read_text("utf8")
    songs = json.loads(t[t.index("{"):t.rindex("}") + 1])
for arg in sys.argv[1:]:
    song, path = arg.split("=", 1)
    songs[song] = bass(path)
OUT.write_text("// generado con tools/bass.py\nwindow.BASS = " + json.dumps(songs, indent=2) + ";\n", "utf8", newline="\n")
