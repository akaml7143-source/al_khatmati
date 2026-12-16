from pathlib import Path, PurePosixPath
from zipfile import ZipFile, BadZipFile
import hashlib, json, re, shutil
ROOT = Path(__file__).resolve().parents[1]
WWW = ROOT / "www"
ASSETS = WWW / "assets"
ARCHIVE = ASSETS / "vahid.zip"
OUTPUT = ASSETS / "vahid-fonts"
HTML = WWW / "index.html"
SW = WWW / "sw.js"
SUPPORTED = {".ttf": ("truetype", b"\x00\x01\x00\x00"), ".otf": ("opentype", b"OTTO"),
             ".woff": ("woff", b"wOFF"), ".woff2": ("woff2", b"wOF2"), ".ttc": ("truetype", b"ttcf")}
if not ARCHIVE.is_file() or not HTML.is_file() or not SW.is_file():
    raise SystemExit("Missing Vahid ZIP, app HTML, or service worker")
OUTPUT.mkdir(parents=True, exist_ok=True)
for old in OUTPUT.iterdir():
    shutil.rmtree(old) if old.is_dir() else old.unlink()
try:
    with ZipFile(ARCHIVE) as archive:
        corrupt = archive.testzip()
        if corrupt: raise SystemExit(f"Corrupt ZIP member: {corrupt}")
        candidates=[]
        for info in archive.infolist():
            if info.is_dir(): continue
            relative=PurePosixPath(info.filename)
            if relative.is_absolute() or ".." in relative.parts: continue
            suffix=relative.suffix.lower()
            if suffix not in SUPPORTED: continue
            if info.file_size <= 0 or info.file_size > 20*1024*1024:
                raise SystemExit(f"Invalid Vahid font size: {info.filename}")
            candidates.append((info,relative,suffix))
        if not candidates: raise SystemExit("No supported font files found in vahid.zip")
        candidates.sort(key=lambda item:(0 if any(w in item[1].name.lower() for w in ("regular","normal","medium")) else 1,item[1].name.lower()))
        generated=[]
        for index,(info,relative,suffix) in enumerate(candidates,1):
            data=archive.read(info); fmt,signature=SUPPORTED[suffix]
            if not data.startswith(signature): raise SystemExit(f"Invalid font header: {info.filename}")
            safe=re.sub(r"[^A-Za-z0-9._-]+","-",relative.stem).strip("-") or f"font-{index}"
            name=f"vahid-{index:02d}-{safe}{suffix}"
            (OUTPUT/name).write_bytes(data)
            generated.append((name,fmt,relative.name,hashlib.sha256(data).hexdigest()))
except BadZipFile as error:
    raise SystemExit(f"Vahid ZIP archive is unreadable: {error}")
def weight(name):
    n=name.lower()
    if "variable" in n: return "100 900"
    for token,value in [("thin",100),("extra-light",200),("extralight",200),("light",300),("medium",500),("semi-bold",600),("semibold",600),("bold",700),("extra-bold",800),("extrabold",800),("black",900),("heavy",900)]:
        if token in n: return str(value)
    return "400"
rules=[]
for filename,fmt,original,digest in generated:
    family = "Vahid Arabic" if "arabic" in original.lower() else "Vahid"
    rules.append("@font-face{font-family:'"+family+"';src:url('./"+filename+"') format('"+fmt+"');font-style:normal;font-weight:"+weight(original)+";font-display:swap;}")
(OUTPUT/"fonts.css").write_text("\n".join(rules)+"\n",encoding="utf-8")
html=HTML.read_text(encoding="utf-8")
link='<link rel="stylesheet" href="assets/vahid-fonts/fonts.css">'
if link not in html:
    html=html.replace('<link rel="manifest" href="manifest.webmanifest">','<link rel="manifest" href="manifest.webmanifest">\n  '+link)
rule='*, *::before, *::after { font-family: "Vahid Arabic", "Vahid", Tahoma, Arial, sans-serif !important; }'
if rule not in html:
    html=html.replace('</style>','\n    /* Vahid is the unified application font. */\n    '+rule+'\n  </style>')
HTML.write_text(html,encoding="utf-8")
sw=SW.read_text(encoding="utf-8")
sw=re.sub(r"const CACHE_NAME = '[^']+';","const CACHE_NAME = 'al-khatmati-v11';",sw)
shell=["./","./index.html","./date-utils.js","./student-ranking.js","./manifest.webmanifest","./assets/Qu.png","./assets/kam.jpg","./assets/vahid-fonts/fonts.css"]
shell.extend("./assets/vahid-fonts/"+item[0] for item in generated)
shell_js = "[" + ", ".join("'" + item + "'" for item in shell) + "]"
sw=re.sub(r"const APP_SHELL = \[.*?\];", "const APP_SHELL = " + shell_js + ";", sw, count=1, flags=re.S)
SW.write_text(sw,encoding="utf-8")
print("Vahid font extracted and applied to every app element.")
for filename,fmt,original,digest in generated: print(f"FONT {original} -> {filename} sha256={digest}")
print(f"OFFLINE CACHE includes {len(generated)} font file(s).")
