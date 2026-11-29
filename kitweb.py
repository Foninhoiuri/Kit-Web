"""Kit Web: direção, componentes e referências para projetos web. Cada parte funciona sozinha.

Uso (Python 3.9+, só biblioteca padrão):
  python kitweb.py instalar PASTA [--site]     põe tudo dentro do projeto: skills, gancho, método, componentes
  python kitweb.py estado [PASTA]              em que etapa o projeto está e o que falta
  python kitweb.py buscar TERMOS               peça pronta: da casa e do acervo, em português, com o comando de instalar
  python kitweb.py componentes [--ver ID | --copiar PASTA]
  python kitweb.py referencias [TERMOS | --ver ID]
  python kitweb.py adicionar --id x --nome X --url https://... --categoria referencia [--licenca MIT] [--tags a,b] [--resumo "..."]
  python kitweb.py manter                      renova o acervo, confere links e avisa skill com versão nova
  python kitweb.py teste
"""
import argparse
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

import acervo
import direcao

KIT = Path(__file__).resolve().parent
CATALOGO = KIT / "catalogo.json"
CACHE = Path.home() / ".kitweb"
INI, FIM = "<!-- kit-web -->", "<!-- /kit-web -->"
ACESSOS = ("gratis", "gratis+pro", "freemium", "pago", "conferir")


def baixar(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "KitWeb"}), timeout=180).read()


# ── direção ────────────────────────────────────────────
def skill(nome, s):
    """Pasta da skill na versão fixada (commit exato), baixada uma vez por máquina."""
    alvo = CACHE / ("%s-%s" % (nome, s["commit"][:12]))
    if not alvo.is_dir():
        tmp = alvo.with_suffix(".tmp")
        shutil.rmtree(tmp, ignore_errors=True)
        with tarfile.open(fileobj=io.BytesIO(baixar("https://codeload.github.com/%s/tar.gz/%s" % (s["repo"], s["commit"])))) as t:
            for m in t.getmembers():
                rel = m.name.partition("/")[2]
                destino = next((para + rel[len(de):] for de, para in s["pastas"].items() if rel == de or rel.startswith(de + "/")), None)
                if m.isfile() and destino and ".." not in Path(destino).parts:
                    p = tmp / destino
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.write_bytes(t.extractfile(m).read())
                    p.chmod(0o755 if m.mode & 0o100 else 0o644)
        tmp.rename(alvo)
    return alvo


def bloco(arquivo, corpo):
    """Grava o trecho do Kit num arquivo do projeto sem tocar no resto."""
    s = direcao.ler(arquivo)
    novo = "%s\n%s\n%s" % (INI, corpo.strip(), FIM)
    s = re.sub(re.escape(INI) + ".*?" + re.escape(FIM), lambda _: novo, s, flags=re.S) if INI in s else (s.rstrip() + "\n\n" + novo).lstrip() + "\n"
    arquivo.write_text(s, encoding="utf-8", newline="\n")


def ligar_gancho(pasta, script):
    alvo = pasta / ".claude/settings.json"
    d = json.loads(direcao.ler(alvo) or "{}")
    cmd = 'py -X utf8 "$CLAUDE_PROJECT_DIR/{0}" 2>/dev/null || python3 -X utf8 "$CLAUDE_PROJECT_DIR/{0}" 2>/dev/null || true'.format(script)
    ferr = "Write|Edit|MultiEdit|Bash|PowerShell"
    for ev in ("SessionStart", "UserPromptSubmit", "SubagentStart", "PreToolUse", "PostToolUse", "Stop"):
        grupos = d.setdefault("hooks", {}).setdefault(ev, [])
        grupos[:] = [g for g in grupos if not any(re.search(r"/(gancho|direcao)\.py", h.get("command", "")) for h in g.get("hooks", []))]
        if ev != "PostToolUse":
            g = {"hooks": [{"type": "command", "command": cmd, "timeout": 10, "shell": "bash"}]}
            grupos.append({"matcher": ferr, **g} if ev == "PreToolUse" else g)
        if not grupos:
            del d["hooks"][ev]
    alvo.parent.mkdir(parents=True, exist_ok=True)
    alvo.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def bash():
    """O Bash de verdade; no Windows o `bash` do PATH costuma ser o do WSL."""
    if os.name != "nt":
        return shutil.which("bash")
    git = shutil.which("git")
    achados = [Path(git).resolve().parents[1] / "bin/bash.exe"] if git else []
    achados += [Path(os.environ.get(v, "C:/")) / "Git/bin/bash.exe" for v in ("ProgramFiles", "LOCALAPPDATA")]
    return next((str(p) for p in achados if p.is_file()), None)


def navegador():
    bases = [os.environ.get(v, "") for v in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")]
    fixos = [Path(b) / r for b in bases if b for r in ("Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe")]
    fixos.append(Path("/Applications/Google Chrome.app"))
    return next((str(p) for p in fixos if p.exists()), None) or next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser", "chrome"))), None)


def requisitos():
    """(nome, achou, para que serve) do que o Kit usa e não instala sozinho."""
    no = shutil.which("node")
    v = subprocess.run([no, "--version"], capture_output=True, text=True).stdout.strip() if no else ""
    num = tuple(int(x) for x in re.findall(r"\d+", v)[:2])
    return [("Python", sys.version.split()[0] if shutil.which("py") or shutil.which("python3") else "", "`py` ou `python3` no PATH, para os ganchos"),
            ("Bash", bash(), "ganchos e Impeccable (no Windows vem com o Git)"),
            ("Node 22.12+", v if num >= (22, 12) else "", "React e Vite%s" % (" (achei %s)" % v if v else "")),
            ("npm", shutil.which("npm"), "dependências do projeto"),
            ("Navegador", navegador(), "capturas da etapa 6 (Chrome, Edge ou Chromium)")]


def preparar_front(pasta):
    """Pasta nova ganha a base React; projeto React existente ganha o que faltar. Devolve o erro, se houver."""
    raiz = next((p for p in [pasta] + [pasta / n for n in ("web", "frontend", "client", "site", "app")] if (p / "package.json").is_file()), None)
    modelo = json.loads(direcao.ler(KIT / "base/package.json") or "{}")
    if not raiz:
        codigo = [p.name for p in pasta.iterdir() if not p.name.startswith(".") and p.suffix.lower() not in (".md", ".png", ".jpg", ".jpeg", ".svg", ".pdf", ".txt") and p.name not in ("marca", "docs")]
        if codigo or not modelo:
            print("Front: pasta com código e sem package.json; nada criado. Crie o front e rode `instalar` de novo.")
            return
        shutil.copytree(KIT / "base", pasta, dirs_exist_ok=True)
        shutil.copytree(pasta_kit(), pasta / "src/kit", dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.teste.ts"))
        print("Front: base React + Vite criada, componentes em src/kit.")
        raiz, faltam = pasta, []
    else:
        try:
            pac = json.loads(direcao.ler(raiz / "package.json"))
        except ValueError:
            return "package.json inválido"
        tem = {**pac.get("dependencies", {}), **pac.get("devDependencies", {}), **pac.get("peerDependencies", {})}
        if "react" not in tem:
            print("Front: package.json sem React; os componentes da casa são React. Nenhum pacote foi acrescentado.")
            return
        faltam = ["react-dom"] if "react-dom" not in tem and "react-native" not in tem else []
    travas = {"pnpm-lock.yaml": "pnpm", "yarn.lock": "yarn", "bun.lock": "bun", "bun.lockb": "bun"}
    ger = next((g for f, g in travas.items() if (raiz / f).is_file()), "npm")
    if (raiz / "node_modules").is_dir() and not faltam:
        return print("Front: dependências já instaladas (%s)." % raiz.name)
    exe = shutil.which(ger)
    if not exe:
        return "%s não encontrado para instalar as dependências" % ger
    cmd = [exe, "add" if ger != "npm" and faltam else "install"] + faltam + (["--no-fund", "--no-audit"] if ger == "npm" else [])
    print("Front: %s" % " ".join([ger] + cmd[1:]), flush=True)
    ok = subprocess.run(cmd, cwd=raiz).returncode == 0
    if not ok and ger == "npm":  # cache do npm apontando para disco que não existe: tenta com um cache próprio
        print("Front: tentando de novo com outro cache", flush=True)
        ok = subprocess.run(cmd + ["--cache", str(CACHE / "npm")], cwd=raiz).returncode == 0
    if not ok:
        return "`%s install` falhou em %s" % (ger, raiz)


def motor(pasta):
    """Baixa agora o motor do Impeccable (conferido por SHA-256), em vez de na primeira tela. Devolve o erro, se houver."""
    b = bash()
    if not b:
        return "motor do Impeccable não instalado: falta o Bash"
    try:
        r = subprocess.run([b, (pasta / ".claude/skills/impeccable/scripts/impeccable").as_posix(), "engine-probe"], cwd=pasta, capture_output=True, text=True, timeout=300)
    except subprocess.TimeoutExpired:
        return "motor do Impeccable: o download demorou demais"
    if not r.stdout.startswith("impeccable-engine"):
        return "motor do Impeccable: " + (r.stderr or r.stdout).strip()[-200:]
    print("motor %s" % r.stdout.strip())


def cmd_instalar(a):
    pasta = Path(a.pasta).resolve()
    if not pasta.is_dir() or pasta == KIT:
        sys.exit("Pasta de projeto inválida: %s" % pasta)
    if a.so_gancho:  # pasta que hospeda vários projetos (Jarvis): usa o Kit daqui, sem copiar nada
        ligar_gancho(pasta, Path(os.path.relpath(KIT / "direcao.py", pasta)).as_posix())
        return print("Gancho ligado em %s" % pasta)
    for nome, s in json.loads(direcao.ler(KIT / "skills.json")).items():
        if s.get("so_site") and not a.site:
            continue
        shutil.copytree(skill(nome, s), pasta / ".claude", dirs_exist_ok=True)
        print("skill %s %s (%s)" % (nome, s["versao"], s["licenca"]))
    dentro = pasta / ".claude/kitweb"
    for n in ("base", "inventario"):
        if KIT != dentro and (KIT / n).is_dir():
            shutil.copytree(KIT / n, dentro / n, dirs_exist_ok=True)
    dentro.mkdir(parents=True, exist_ok=True)
    origem = KIT / "componentes" if (KIT / "componentes").is_dir() else KIT
    for p in [KIT / n for n in ("kitweb.py", "direcao.py", "acervo.py", "acervo.json", "catalogo.json", "skills.json", "DIRECAO.md")] + [origem / "docs.json"]:
        if p.resolve() != (dentro / p.name).resolve():
            shutil.copy2(p, dentro / p.name)
    if (origem / "kit").resolve() != (dentro / "kit").resolve():
        shutil.copytree(origem / "kit", dentro / "kit", dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.teste.ts"))
    ligar_gancho(pasta, ".claude/kitweb/direcao.py")
    corpo = """## Kit Web: como se faz interface neste projeto

Antes de qualquer tela, leia `.claude/kitweb/DIRECAO.md` e siga as etapas na ordem; `python .claude/kitweb/kitweb.py estado` diz onde
o projeto está. Identidade, direção de arte e o símbolo animado fazem parte do método: não espere ninguém pedir. Reutilize antes de
criar (`kitweb.py buscar`). Conte o caminho: o que entendeu e o que vem, e uma linha ao fechar cada etapa. Código pelo Ponytail.
Skills em `.claude/skills`: impeccable (direção e revisão), ponytail (código), ux-heuristics%s.""" % (", design-taste-frontend (só site)" if a.site else "")
    bloco(pasta / "CLAUDE.md", corpo)
    bloco(pasta / "AGENTS.md", corpo)
    ign = pasta / ".gitignore"
    linhas = direcao.ler(ign).splitlines()
    novas = [x for x in ("node_modules/", "dist/", ".env", ".env.*", "!.env.example", ".claude/skills/", ".claude/agents/impeccable-*", ".claude/kitweb/", ".impeccable/config.local.json") if x not in linhas]
    if novas:
        ign.write_text("\n".join(linhas + novas) + "\n", encoding="utf-8", newline="\n")
    erros = [e for e in (motor(pasta), preparar_front(pasta)) if e]
    print("\nRequisitos:")
    for nome, achou, para in requisitos():
        print("  %s %s" % ("ok   " if achou else "FALTA", nome if achou else "%s: %s" % (nome, para)))
        if not achou:
            erros.append("falta " + nome)
    print("\nInstalado em %s. Reinstalar atualiza. Abra uma sessão nova da IA nessa pasta.\n" % pasta)
    cmd_estado(a)
    if erros:
        sys.exit("\nInstalação incompleta:\n- " + "\n- ".join(erros))


def cmd_estado(a):
    pasta = Path(a.pasta).resolve()
    for n, f in direcao.medir(pasta):
        print("%-12s %s" % (n, "ok" if not f else "falta: " + "; ".join(f)))
    rev = pasta / ".impeccable/review"
    print("%-12s %d captura(s)%s" % ("6 Conferir", len([p for p in rev.rglob("*") if p.suffix in (".png", ".jpg", ".jpeg", ".webp")]) if rev.is_dir() else 0,
                                     ", com veredito" if (rev / "veredito.md").is_file() else ", sem veredito"))
    print("%-12s %s" % ("7 Registrar", "ok" if (pasta / "DESIGN.md").is_file() else "falta DESIGN.md"))


# ── componentes ────────────────────────────────────────
def pasta_kit():
    return KIT / "componentes/kit" if (KIT / "componentes/kit").is_dir() else KIT / "kit"


def cmd_componentes(a):
    docs = direcao.dados("docs.json")
    if a.ver:
        c = docs.get(a.ver) or sys.exit("Ids: " + ", ".join(docs))
        print("# %s (%s)\n%s\n\n%s\n\n%s\n" % (c["nome"], c["categoria"], c["descricao"], c["importar"], c["uso"]))
        return print("\n".join("  %s: %s (padrão %s) — %s" % tuple(p) for p in c["props"]))
    if a.copiar:
        destino = Path(a.copiar) / "kit"
        shutil.copytree(pasta_kit(), destino, dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.teste.ts"))
        return print("Copiado para %s. Importe './kit/kit.css' uma vez; a cor da marca entra em --kw-acento. Não edite a cópia." % destino)
    for i, c in docs.items():
        print("%-16s %s" % (i, c["nome"]))


def cmd_buscar(a):
    texto = " ".join(a.termos)
    casa = [(i, c) for i, c in direcao.dados("docs.json").items() if acervo.partes(i + " " + c["nome"]) & acervo.partes(texto)]
    for i, c in casa:
        print("kit:%s — %s" % (i, c["nome"]))
    for i in acervo.buscar(texto, a.n):
        print("acervo:%s — %s\n    %s" % (i["id"], i["resumo"], acervo.instalar(i)))
    for lib, grupo, x in acervo.buscar_inventario(texto, catalogo(), a.n):
        aviso = " [paga: só referência]" if x.get("pro") is True or lib["acesso"] == "pago" else " [confira o plano: %s]" % lib["acesso"] if lib["acesso"] != "gratis" else ""
        print("lib:%s — %s (%s)%s\n    %s" % (lib["id"], x["nome"], grupo, aviso, lib["url"]))


# ── referências ────────────────────────────────────────
def catalogo():
    return json.loads(direcao.ler(CATALOGO))


def linha(i):
    aviso = "\n  ! " + i["cuidado"] if i.get("cuidado") else ""
    if i["acesso"] in ("pago", "gratis+pro", "freemium"):
        aviso += "\n  ! Parte paga: só referência; a ideia se recria do zero, sem abrir o código."
    return "lib:%s — %s | %s | %s\n  %s\n  %s%s" % (i["id"], i["nome"], i["acesso"], i["licenca"], i["url"], i.get("resumo", ""), aviso)


def cmd_referencias(a):
    d = catalogo()
    if a.ver:
        print(linha(next((i for i in d["itens"] if i["id"] == a.ver), None) or sys.exit("Não existe: " + a.ver)))
        for g in json.loads(direcao.ler(KIT / "inventario" / (a.ver + ".json")) or "{}").get("grupos", []):
            print("- %s (%d): %s" % (g["nome"], len(g["itens"]), "; ".join(x["nome"] + (" [Pro]" if x.get("pro") is True else "") for x in g["itens"][:40])))
        return
    busca = acervo.partes(" ".join(a.termos))
    if not busca:
        for c, desc in d["categorias"].items():
            print("%s: %s\n  %s" % (c, desc, ", ".join(i["id"] for i in d["itens"] if i["categoria"] == c)))
        return
    nota = lambda i: len(busca & acervo.partes(" ".join([i["id"], i["nome"], i["categoria"], i.get("resumo", "")] + i["tags"])))
    for i in sorted((i for i in d["itens"] if nota(i)), key=nota, reverse=True)[:10]:
        print(linha(i))


def cmd_adicionar(a):
    d = catalogo()
    if a.categoria not in d["categorias"] or a.acesso not in ACESSOS or not re.match(r"^https?://", a.url):
        sys.exit("Categoria (%s), acesso (%s) ou URL inválidos." % (", ".join(d["categorias"]), ", ".join(ACESSOS)))
    if any(i["id"] == a.id or i["url"].rstrip("/").lower() == a.url.rstrip("/").lower() for i in d["itens"]):
        sys.exit("Já existe.")
    lista = lambda t: [x.strip() for x in t.split(",") if x.strip()]
    d["itens"].append({"id": a.id, "nome": a.nome, "url": a.url, "categoria": a.categoria, "stack": lista(a.stack) or ["qualquer"], "acesso": a.acesso,
                       "licenca": a.licenca, "tags": lista(a.tags), "resumo": a.resumo, "cuidado": a.cuidado, "adicionado": date.today().isoformat()})
    CATALOGO.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(linha(d["itens"][-1]))


# ── manutenção ─────────────────────────────────────────
def cmd_manter(a):
    acervo.atualizar()
    for nome, s in json.loads(direcao.ler(KIT / "skills.json")).items():
        try:
            nova = json.loads(baixar("https://api.github.com/repos/%s/releases/latest" % s["repo"]))["tag_name"]
        except (OSError, KeyError):
            continue
        # não troca sozinho: é texto de terceiros que vira instrução; leia o que mudou e troque versão e commit
        print("%s %s%s" % (nome, s["versao"], "" if nova == s["versao"] else "  -> saiu " + nova))

    def responde(u):
        try:
            return u, urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=15).status
        except Exception as e:  # noqa: BLE001 — só relatório; 403 costuma ser bloqueio de robô
            return u, getattr(e, "code", type(e).__name__)
    with ThreadPoolExecutor(8) as pool:
        for u, r in pool.map(responde, [i["url"] for i in catalogo()["itens"]]):
            if r != 200:
                print(r, u)


def cmd_teste(a):
    d, docs = catalogo(), direcao.dados("docs.json")
    ids = [i["id"] for i in d["itens"]]
    assert len(ids) == len(set(ids)) and all(i["categoria"] in d["categorias"] and i["acesso"] in ACESSOS for i in d["itens"])
    assert acervo.buscar("grafico area")[0]["id"] == "bklit/area-chart"
    fonte = "".join(p.read_text(encoding="utf-8") for p in pasta_kit().glob("*.tsx"))
    for peca in re.findall(r"[A-Z]\w+", " ".join(direcao.CAMPOS.values())):
        assert re.search(r"export function %s\b" % peca, fonte), "a trava manda usar %s, que não existe" % peca
    assert all(len(p) == 4 for c in docs.values() for p in c["props"])
    assert all(len(s["commit"]) == 40 for s in json.loads(direcao.ler(KIT / "skills.json")).values())
    assert acervo.total_inventario() >= 30 and acervo.buscar_inventario("fundo animado", d)
    assert all({"nome", "itens"} <= set(g) for p in (KIT / "inventario").glob("*.json") for g in json.loads(direcao.ler(p))["grupos"])
    direcao.teste()
    print("ok: %d componentes, %d no acervo, %d referências" % (len(docs), len(acervo.ler()["itens"]), len(ids)))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="Kit Web: direção, componentes e referências.")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("instalar")
    s.add_argument("pasta")
    s.add_argument("--site", action="store_true", help="site de empresa: instala também a Taste")
    s.add_argument("--so-gancho", action="store_true", help="pasta que hospeda vários projetos")
    sub.add_parser("estado").add_argument("pasta", nargs="?", default=".")
    s = sub.add_parser("buscar")
    s.add_argument("termos", nargs="+")
    s.add_argument("--n", type=int, default=10)
    s = sub.add_parser("componentes")
    s.add_argument("--ver", metavar="ID")
    s.add_argument("--copiar", metavar="PASTA")
    s = sub.add_parser("referencias")
    s.add_argument("termos", nargs="*")
    s.add_argument("--ver", metavar="ID")
    s = sub.add_parser("adicionar")
    for c in ("id", "nome", "url", "categoria"):
        s.add_argument("--" + c, required=True)
    for c, v in (("stack", ""), ("acesso", "conferir"), ("licenca", "conferir"), ("tags", ""), ("resumo", ""), ("cuidado", "")):
        s.add_argument("--" + c, default=v)
    sub.add_parser("manter")
    sub.add_parser("teste")
    a = p.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
