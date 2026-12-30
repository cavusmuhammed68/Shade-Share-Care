"""Build the website from its sources. Run it after changing anything in index.html or assets/.

  assets/js/*.js         -> assets/site.js      one ordinary script, so the page also opens with a double click
  assets/data, i18n      -> assets/web/*.js     the same data as scripts, for the same reason
  assets/i18n/en.json    -> index.html          English text is in the page itself, before any script runs
  everything             -> dist/cool-within-reach.html   one file to send or to embed in Streamlit
"""
import base64
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODULES = ["core", "i18n", "livemap", "people", "block", "study", "world", "live", "atlas", "app"]  # each may use the ones before it
LIBRARY = ["https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/5.24.1/maplibre-gl.min.js", "https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js"]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def module(name: str) -> str:
    src = read(f"assets/js/{name}.js")
    src = re.sub(r"import \* as (\w+) from '\./(\w+)\.js';", r"const \1 = __\2;", src)
    src = re.sub(r"import \{([^}]+)\} from '\./(\w+)\.js';", r"const {\1} = __\2;", src)
    names = re.findall(r"^export (?:const|function|class|async function) (\w+)", src, flags=re.M)
    src = re.sub(r"^export ", "", src, flags=re.M)
    return f"const __{name} = (() => {{\n{src}\nreturn {{ {', '.join(names)} }};\n}})();"


def look(d: dict, key: str) -> str:
    for k in key.split("."):
        d = d[k]
    return d


def fill(page: str, en: dict) -> str:
    def put(m: re.Match) -> str:
        text = look(en, m[4])
        return m[1] + html.escape(text.split(" ")[0] if "data-short" in m[3] else text, quote=False) + m[6]

    return re.sub(r'(<(\w+)((?:\s[^<>]*?)?\sdata-t="([\w.]+)"[^<>]*)>)([^<]*)(</\2>)', put, page)


def swap(page: str, old: str, new: str) -> str:
    if page.count(old) != 1:
        raise SystemExit(f"Expected exactly one of: {old[:80]}")
    return page.replace(old, new)


def main() -> None:
    data = {f"{d}/{f.stem}": json.loads(f.read_text(encoding="utf-8")) for d in ("data", "i18n") for f in sorted((ROOT / "assets" / d).glob("*.json"))}
    page = fill(read("index.html"), data["i18n/en"])
    (ROOT / "index.html").write_text(page, encoding="utf-8")
    site = "/* Built by build.py from assets/js. Edit the files there, not this one. */\n(function () {\n'use strict';\nif (window.CWR_CAN === false) return;\n" + "\n".join(module(m) for m in MODULES) + "\n}());\n"
    (ROOT / "assets/site.js").write_text(site, encoding="utf-8")
    web = ROOT / "assets/web"
    web.mkdir(exist_ok=True)
    pack = lambda v: json.dumps(v, separators=(",", ":"), ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029").replace("</", "<\\/")
    for k, v in data.items():
        (web / (k.replace("/", "-") + ".js")).write_text(f'window.CWR_DATA=window.CWR_DATA||{{}};window.CWR_DATA["{k}"]={pack(v)};\n', encoding="utf-8")

    safe = lambda js: js.replace("</script", "<\\/script")
    fonts = re.sub(r"url\(\.\./fonts/([^)]+)\)", lambda m: "url(data:font/woff2;base64," + base64.b64encode((ROOT / "assets/fonts" / m[1]).read_bytes()).decode() + ")", read("assets/css/fonts.css"))
    one = swap(page, '<link rel="stylesheet" href="assets/css/fonts.css">', f"<style>{fonts}</style>")
    one = swap(one, '<link rel="stylesheet" href="assets/css/style.css" id="css">', f'<style id="css">\n{read("assets/css/style.css")}</style>')
    start = re.search(r'<script id="start">.*?</script>', one, flags=re.S)[0]
    inline = (
        "<script>\n(function () {\n  var W = window, " + re.search(r"var css = (W\.CSS.*?;)", start, flags=re.S)[0][4:] + " W.CWR_CAN = !!ok;\n}());\n</script>\n"
        + "<script>window.CWR_NOPICS=1;window.CWR_MAPCSS=" + json.dumps(LIBRARY[0].replace(".js", ".css")) + ";window.CWR_MAPLIB=" + json.dumps(LIBRARY) + ";</script>\n"
        + "<script>window.CWR_DATA=" + pack(data) + ";</script>\n<script>\n" + safe(site) + "</script>\n<script>\n"
        + "if (!window.CWR_OK) { (function () { var D = document, c = D.getElementById('css'), s = D.createElement('style'); if (c) { c.parentNode.removeChild(c); } D.documentElement.className = 'basic'; s.appendChild(D.createTextNode("
        + json.dumps(read("assets/css/basic.css")) + ")); D.getElementsByTagName('head')[0].appendChild(s);\n" + safe(read("assets/basic.js")) + "}()); }\n</script>"
    )
    one = swap(one, start, inline)
    out = ROOT / "dist" / "cool-within-reach.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(one, encoding="utf-8")
    for f in ("index.html", "assets/site.js", "dist/cool-within-reach.html"):
        print(f"{f:32s}{(ROOT / f).stat().st_size / 1e6:6.2f} MB")


if __name__ == "__main__":
    main()
