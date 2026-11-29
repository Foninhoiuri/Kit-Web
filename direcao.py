"""Direção do Kit Web: mede em que etapa o projeto está (pelos arquivos dele), conduz a IA e barra tela fora de hora.

Como gancho do Claude Code lê o evento pela entrada padrão. O método está em DIRECAO.md; aqui só se mede e se cobra.
  python direcao.py teste
Erro aqui nunca trava a sessão. Funciona copiado para dentro do projeto (.claude/kitweb), sem depender da pasta do Kit.
"""
import json
import os
import re
import sys
import tempfile
import time
import unicodedata
from pathlib import Path

AQUI = Path(__file__).resolve().parent
TELA = r"\.(?:tsx|jsx|vue|svelte|astro|html)"
UI = r"\.(?:tsx|jsx|vue|svelte|astro|html|css|scss)"
WEB = re.compile(r"\b(kit ?web|web ?kit|site|landing|pagina|telas?|interface|layout|front ?end|componentes?|dashboard|painel|apps?|modal|sidebar|"
                 r"botao|botoes|cards?|hero|menu|ux|ui|design|css|tailwind|react|vite|responsiv\w*|animac\w+|visual|icones?|logo|formulario|galeria)\b")
BLOCOS = ("THESIS", "OWN-WORLD", "STORY", "FIRST VIEWPORT", "FORM")
CAMPOS = {"date": "CampoData", "datetime-local": "CampoData + CampoHora", "month": "CampoData", "week": "CampoData", "time": "CampoHora",
          "number": "Contador, CampoMoeda ou Barra", "range": "Barra", "color": "SeletorCor"}
# peças prontas e ferramentas não são tela: não pedem contrato
LIVRE = {"ui", "kit", "galeria", "extraidos", ".impeccable", ".claude", "node_modules", "dist", "build", "tests", "__tests__", "marca"}
PONYTAIL = """Ponytail (etapa 5): leia o código que a mudança toca antes de escrever. Pare no primeiro que resolve por inteiro: 1 precisa existir?
2 já há no projeto? (a peça da casa vence o widget nativo) 3 biblioteca padrão ou plataforma 4 dependência já instalada 5 uma linha clara
6 o mínimo que funciona. Nada de abstração, opção ou "para depois". Corrija a causa no código compartilhado. Nunca corte validação,
erro que perde dado, segurança, acessibilidade nem o que foi pedido. Regras completas: skill ponytail."""


def sem_acento(t):
    return unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()


def ler(p):
    try:
        return Path(p).read_text(encoding="utf-8-sig")
    except (OSError, ValueError):
        return ""


def dados(nome):
    for p in (AQUI / nome, AQUI / "componentes" / nome):
        if p.is_file():
            return json.loads(ler(p))
    return {}


# ── medir o projeto ────────────────────────────────────
def bloco(texto, nome):
    """Texto de um bloco `NOME: ...` até o próximo bloco em maiúsculas (aceita **NOME:** e NOME em título)."""
    m = re.search(r"(?ms)^[#*\s>-]*%s\b[*\s]*[:—-]?\s*(.*?)(?=^[#*\s>-]*[A-Z][A-Z -]{3,}\b[*\s]*[:—-]|^## |\Z)" % re.escape(nome), texto)
    return m.group(1).strip(" *\n") if m else ""


def pecas_erradas(texto, pasta):
    """Peças declaradas que não existem de verdade (ou `novo` sem motivo)."""
    ids = {"kit": set(dados("docs.json")), "lib": {i["id"] for i in dados("catalogo.json").get("itens", [])},
           "acervo": {i["id"] for i in dados("acervo.json").get("itens", [])}}
    linhas = [x.strip(" `*-\t") for x in re.split(r"[\n;|]|,(?=\s*(?:kit|acervo|lib|arquivo|novo):)", texto)]
    linhas, erradas = [x for x in linhas if x], []
    for x in linhas:
        tipo, _, resto = x.partition(":")
        alvo = (re.split(r"[\s=(]", resto.strip()) or [""])[0].strip("`")
        if tipo in ids and alvo in ids[tipo] or tipo == "arquivo" and alvo and (pasta / alvo).exists():
            continue
        if tipo == "novo" and len(resto.partition("=")[2].strip()) >= 20:
            continue
        erradas.append(x[:80])
    return erradas if linhas else ["(nenhuma peça declarada)"]


def componente_marca(pasta):
    m = re.search(r"Componente:\s*\**\s*`?([^\s`*]+)", ler(pasta / "marca/IDENTIDADE.md"))
    return m.group(1) if m else ""


def contrato_de(pasta, arquivo):
    """Contrato que cita o arquivo da tela, pelo caminho ou pelo nome."""
    nome = Path(arquivo).name
    return next((t for t in map(ler, sorted((pasta / ".impeccable/surfaces").glob("*.md"))) if re.search(r"(?<![\w-])" + re.escape(nome), t)), "")


def medir(pasta, arquivo=None):
    """[(etapa, o que falta)] do projeto; com `arquivo`, mede o contrato daquela tela."""
    pasta = Path(pasta)
    produto, ident = ler(pasta / "PRODUCT.md"), ler(pasta / "marca/IDENTIDADE.md")
    f2 = []
    if len(ident) < 400:
        f2.append("marca/IDENTIDADE.md com o significado do símbolo")
    else:
        if len(set(re.findall(r"#[0-9a-fA-F]{6}\b", ident))) < 3:
            f2.append("paleta com 3 cores ou mais")
        tabela = re.search(r"(?ms)^## S[íi]mbolo na interface\s*(.*?)(?=^## |\Z)", ident)
        if not tabela or len(re.findall(r"(?m)^\|", tabela.group(1))) < 4:
            f2.append("tabela `## Símbolo na interface` (estado, o que faz, que dado mostra)")
        if not componente_marca(pasta):
            f2.append("`Componente: caminho` do símbolo")
    if not any((pasta / "marca").rglob("*.svg")):
        f2.append("o símbolo em marca/*.svg")
    contratos = [contrato_de(pasta, arquivo)] if arquivo else [ler(p) for p in (pasta / ".impeccable/surfaces").glob("*.md")]
    c = next((x for x in contratos if x), "")
    f3 = [] if len(bloco(c, "ESCOLHA")) >= 8 else ["estrutura escolhida (`ESCOLHA:` no contrato)"]
    if not c:
        f4 = ["contrato em .impeccable/surfaces/ que cite %s" % (Path(arquivo).name if arquivo else "a tela")]
    else:
        f4 = ["bloco " + b for b in BLOCOS if len(bloco(c, b)) < 30]
        if len(bloco(c, "MARCA")) < 20:
            f4.append("`MARCA:` que dado o símbolo mostra nesta tela (ou por que não aparece)")
        f4 += ["peça inexistente: " + e for e in pecas_erradas(bloco(c, "PECAS") or bloco(c, "PEÇAS"), pasta)]
    return [("1 Produto", [] if len(produto) >= 400 else ["PRODUCT.md (quem usa, quando, tarefa, sucesso)"]), ("2 Marca", f2), ("3 Estrutura", f3), ("4 Contrato", f4)]


def campos_crus(texto):
    """Campos do navegador que a casa já tem prontos."""
    achados = {t.lower() for t in re.findall(r"""\btype=\{?["'](date|datetime-local|month|week|time|number|range|color)["']""", texto or "", re.I)}
    return ["`type=\"%s\"`: use %s" % (t, CAMPOS[t]) for t in sorted(achados)]


# ── estado da sessão: só o que os arquivos não contam (o que foi editado) ──
def arquivo_estado(sessao):
    return Path(tempfile.gettempdir()) / "kitweb-estado" / (re.sub(r"[^\w-]", "", sessao or "x") + ".json")


def estado(sessao):
    try:
        return json.loads(ler(arquivo_estado(sessao)) or "{}")
    except ValueError:
        return {}


def gravar(sessao, e):
    p = arquivo_estado(sessao)
    p.parent.mkdir(exist_ok=True)
    tmp = p.with_suffix(".%d.tmp" % os.getpid())  # ganchos paralelos: nunca um JSON pela metade
    tmp.write_text(json.dumps(e), encoding="utf-8")
    os.replace(tmp, p)


# ── o que vai para o contexto ──────────────────────────
def contexto(pasta):
    cli = 'python "%s"' % (AQUI / "kitweb.py").as_posix()
    kit, acervo, cat = dados("docs.json"), dados("acervo.json").get("itens", []), dados("catalogo.json").get("itens", [])
    t = ["# KIT WEB: direção, componentes e referências (K = `%s`)" % cli,
         "Método: %s. Conte o caminho: antes de começar, em até 3 linhas, o que entendeu, a etapa e o que vem; ao fechar cada etapa, uma linha." % (AQUI / "DIRECAO.md").as_posix(),
         "1 Produto (PRODUCT.md) > 2 Marca (significado, SVG, paleta, símbolo trabalhando) > 3 Estrutura (o usuário escolhe entre 3) > "
         "4 Contrato da tela (inclui MARCA e PECAS) > 5 Construir > 6 Conferir (capturas mobile e desktop, revisor) > 7 DESIGN.md. "
         "Identidade e animação do símbolo são parte do método, não esperam pedido. Ajuste em tela que já existe: só 5 e 6.",
         "Componentes da casa (`K componentes --ver ID`): " + ", ".join(kit),
         "Procurar peça: `K buscar TERMOS` (%d componentes instaláveis e o inventário de 34 bibliotecas, em português). Referências: `K referencias [TERMOS]` (%d)." % (len(acervo), len(cat))]
    if pasta:
        m = medir(pasta)
        t.append("Projeto %s: " % Path(pasta).name + "; ".join("%s %s" % (n, "ok" if not f else "FALTA " + ", ".join(f)) for n, f in m) + ".")
    return "\n".join(t) + "\n" + PONYTAIL


# ── eventos ────────────────────────────────────────────
def raiz_web(caminho):
    p = Path(caminho).resolve()
    if Path(tempfile.gettempdir()).resolve() in p.parents:
        return None
    achadas = [d for d in p.parents if (d / "package.json").is_file() or (d / ".git").exists() or (d / "PRODUCT.md").is_file()]
    # front em web/ ou frontend/: a raiz é a do projeto, onde moram PRODUCT.md e marca/
    if len(achadas) > 1 and achadas[0].name in ("web", "frontend", "client", "site", "app"):
        return achadas[1]
    if achadas and achadas[0].name in ("web", "frontend", "client", "site") and achadas[0].parent.name != "Repositórios":
        return achadas[0].parent
    return achadas[0] if achadas else None


def livre(arquivo, raiz):
    rel = Path(os.path.relpath(Path(arquivo).resolve(), raiz)).parts
    return bool(LIVRE & set(rel[:-1])) or bool(re.search(r"\.(test|spec|stories)\.", rel[-1]))


def escrita(ev):
    """(arquivo, é tela nova, texto) que a ferramenta vai gravar, ou None."""
    ent, cwd, ferr = ev.get("tool_input") or {}, Path(ev.get("cwd") or "."), ev.get("tool_name")
    if ferr in ("Write", "Edit", "MultiEdit"):
        f = ent.get("file_path", "")
        texto = ent.get("content") or ent.get("new_string") or "\n".join(e.get("new_string", "") for e in ent.get("edits", []))
        return (cwd / f, ferr == "Write", texto) if re.search(UI + "$", f, re.I) else None
    cmd = ent.get("command", "")
    # shortcut: o nome da tela tem que ser o alvo da gravação; caminho em variável ou script externo passa, a etapa 6 ainda cobra captura
    for r, nova in ((r">{1,2}\s*[\"']?([^\s\"'|;&<>]+%s)\b", True), (r"\b(?:sed|perl)\s+-\w*i[^\n;|&]*?([^\s\"']+%s)\b", False),
                    (r"\b(?:Set-Content|Out-File|tee)\b[^\n;|]*?([^\s\"']+%s)\b", True), (r"\bopen\(\s*[rfbu]?[\"']([^\"'\n]+%s)[\"']\s*,\s*(?:mode=)?[\"'][wax]", True),
                    (r"\b(?:writeFile|writeFileSync)\(\s*[\"'`]([^\"'`\n]+%s)[\"'`]", True), (r"[\"']([^\"'\n]+%s)[\"']\s*\)+\.write_(?:text|bytes)", True)):
        m = re.search(r % UI, cmd, re.I)
        if m:
            f = cwd / re.sub(r"^/([a-zA-Z])/", r"\1:/", m.group(1))
            return (f, nova and not f.exists(), cmd)
    return None


def negar(motivo):
    return {"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": "Kit Web: " + motivo}}


def explicou(transcricao):
    """A IA já disse algo ao usuário depois da última mensagem dele? Sem transcrição legível, presume que sim."""
    disse, leu = False, False
    for linha in (ler(transcricao) or "").splitlines() if transcricao else []:
        try:
            d = json.loads(linha)
        except ValueError:
            continue
        c = (d.get("message") or {}).get("content")
        partes = c if isinstance(c, list) else [{"type": "text", "text": c or ""}]
        if d.get("type") == "user" and not d.get("isMeta") and not any(x.get("type") == "tool_result" for x in partes):
            disse, leu = False, True
        elif d.get("type") == "assistant" and any(x.get("type") == "text" and len(x.get("text", "")) >= 80 for x in partes):
            disse = True
    return disse or not leu


def antes(ev):
    e = escrita(ev)
    raiz = e and raiz_web(e[0])
    if not raiz or livre(e[0], raiz):
        return None
    arq, nova, texto = e
    crus = campos_crus(texto)
    if crus:
        return negar("a casa já tem esse campo pronto.\n- " + "\n- ".join(crus) + "\nVeja `kitweb.py componentes --ver ID` (aceitam `name`, servem em formulário).")
    # o próprio componente do símbolo pertence à etapa 2, antes de qualquer contrato
    if not nova or not re.search(TELA + "$", arq.name, re.I) or Path(componente_marca(raiz) or "-").name == arq.name:
        return None
    falta = [(n, f) for n, f in medir(raiz, arq) if f]
    if not falta:
        return None
    return negar("%s é tela nova e o projeto ainda não chegou na etapa 5.\n%s\n\nFeche uma etapa por vez, na ordem (método em %s). Cada uma é um arquivo no projeto %s."
                 % (arq.name, "\n".join("- %s: %s" % (n, "; ".join(f)) for n, f in falta), (AQUI / "DIRECAO.md").as_posix(), raiz.name))


def fim(e):
    """O que falta conferir do que foi editado nesta sessão."""
    falta = []
    for raiz, p in e.get("editou", {}).items():
        raiz, rev = Path(raiz), Path(raiz) / ".impeccable/review"
        fotos = [f for f in rev.rglob("*") if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp") and f.stat().st_mtime >= p["quando"] - 2 and f.stat().st_size > 3000] if rev.is_dir() else []
        for nome in ("mobile", "desktop"):
            if not any(nome in f.name.lower() for f in fotos):
                falta.append("%s: captura %s em .impeccable/review/, posterior à última edição" % (raiz.name, nome))
        novas = [Path(n) for n in p["novas"] if Path(n).is_file()]
        ver = rev / "veredito.md"
        if novas and not (ver.is_file() and ver.stat().st_mtime >= p["inicio"] and re.match(r"\W*APROVADO", ler(ver) or "")):
            falta.append("%s: veredito do revisor sobre a tela nova em .impeccable/review/veredito.md, com APROVADO na primeira linha (reprovado: corrija e peça de novo)" % raiz.name)
        comp = componente_marca(raiz)
        for n in novas if comp else []:
            marca = bloco(contrato_de(raiz, n), "MARCA")
            if marca and not re.match(r"(?i)n[ãa]o aparece", marca) and n.name != Path(comp).name and not re.search(r"\b%s\b" % re.escape(Path(comp).stem), ler(n), re.I):
                falta.append("%s: o contrato promete o símbolo (%s), mas a tela não usa %s" % (n.name, marca[:60], comp))
    return falta


def tratar(ev):
    nome, sessao = ev.get("hook_event_name"), ev.get("session_id", "")
    e = estado(sessao)
    if nome in ("UserPromptSubmit", "SessionStart", "SubagentStart"):
        raiz = raiz_web(Path(ev.get("cwd") or ".") / "x")
        if nome == "UserPromptSubmit" and not e.get("web") and (WEB.search(sem_acento(ev.get("prompt", ""))) or raiz and (raiz / "PRODUCT.md").is_file()):
            e["web"] = True
            gravar(sessao, e)
        if not e.get("web"):
            return None
        return {"hookSpecificOutput": {"hookEventName": nome, "additionalContext": contexto(raiz or next(iter(reversed(list(e.get("editou", {})))), None))}}
    if nome == "PreToolUse":
        ent = ev.get("tool_input") or {}
        alvo = ent.get("file_path") or (ent.get("command", "") if ">" in ent.get("command", "") else "")
        # uma cobrança por sessão: a transcrição pode atrasar e a trava não pode virar laço
        if e.get("web") and not e.get("cobrou") and re.search(r"PRODUCT\.md|IDENTIDADE\.md|\.impeccable[/\\]surfaces", alvo):
            e["cobrou"] = True
            gravar(sessao, e)
            if not explicou(ev.get("transcript_path")):
                return negar("conte o caminho antes de gravar. Em até 3 linhas, escritas ao usuário: o que entendeu, a lógica que vai seguir e "
                             "o que será medido em cada etapa. Depois repita a gravação.")
        r = antes(ev)
        w = None if r else escrita(ev)
        raiz = w and raiz_web(w[0])
        if raiz and not livre(w[0], raiz):
            p = e.setdefault("editou", {}).setdefault(str(raiz), {"inicio": time.time(), "novas": []})
            p["quando"] = time.time()
            if w[1] and re.search(TELA + "$", w[0].name, re.I) and str(w[0]) not in p["novas"]:
                p["novas"].append(str(w[0]))
            e["web"] = True
            gravar(sessao, e)
        return r
    if nome == "Stop" and not ev.get("stop_hook_active"):
        falta = fim(e)
        if falta:
            return {"decision": "block", "reason": "Kit Web, etapa 6 (conferir):\n- " + "\n- ".join(falta) + "\nFaça agora. Se algo não dá para fazer aqui, diga ao usuário exatamente o quê e por quê."}
    return None


def teste():
    with tempfile.TemporaryDirectory() as tmp, tempfile.TemporaryDirectory(dir=AQUI.parent, prefix="kitweb-teste-") as pr:
        pr, sid = Path(pr), "teste-%d" % os.getpid()
        (pr / "package.json").write_text("{}")
        (pr / "src").mkdir()
        tela = pr / "src/Hoje.tsx"
        ev = lambda n, **k: tratar({"hook_event_name": n, "session_id": sid, "cwd": str(pr), **k})
        pre = lambda f=tela, t="oi", ferr="Write": ev("PreToolUse", tool_name=ferr, tool_input={"file_path": str(f), "content": t, "new_string": t})
        sh = lambda c: ev("PreToolUse", tool_name="Bash", tool_input={"command": c})
        pede = lambda p, s: tratar({"hook_event_name": "UserPromptSubmit", "session_id": sid + s, "cwd": tmp, "prompt": p})
        assert pede("qual o saldo do banco?", "a") is None and "KIT WEB" in pede("cria um botão", "b")["hookSpecificOutput"]["additionalContext"]
        assert pede("ok, continua", "b"), "depois de ligado vale em toda rodada"
        motivo = lambda r: r["hookSpecificOutput"]["permissionDecisionReason"]
        for n in ("1 Produto", "2 Marca", "3 Estrutura", "4 Contrato"):
            assert n in motivo(pre()), n
        assert pre(pr / "src/ui/button.tsx") is None and pre(pr / "server.py") is None and pre(Path(tmp) / "x.tsx") is None
        assert sh("cat > src/Hoje.tsx <<'EOF'") and sh("open('src/Hoje.tsx','w').write(x)") and not sh("grep x src/Hoje.tsx 2>/dev/null")
        assert not sh("open('a.md','w').write('fala da Hoje.tsx')") and not sh("open('src/Hoje.tsx', encoding='utf-8').read()")
        (pr / "PRODUCT.md").write_text("produto " * 60)
        (pr / "marca").mkdir()
        (pr / "marca/simbolo.svg").write_text("<svg/>")
        ident = "# Identidade\n" + "a rotina é uma batida " * 20 + "\n#1b4d3e #e9f2ec #e3a948\nComponente: `src/onda.tsx`\n"
        (pr / "marca/IDENTIDADE.md").write_text(ident, encoding="utf-8")
        assert "Símbolo na interface" in motivo(pre())
        (pr / "marca/IDENTIDADE.md").write_text(ident + "## Símbolo na interface\n| a | b |\n|---|---|\n| x | y |\n| z | w |\n", encoding="utf-8")
        assert "2 Marca" not in motivo(pre())
        assert pre(pr / "src/onda.tsx") is None, "o componente do símbolo nasce na etapa 2"
        sup = pr / ".impeccable/surfaces"
        sup.mkdir(parents=True)
        corpo = "# src/Hoje.tsx\n" + "\n".join("%s: %s" % (b, "texto de verdade que ocupa este bloco inteiro") for b in BLOCOS)
        grava = lambda extra: (sup / "hoje.md").write_text(corpo + "\n" + extra, encoding="utf-8")
        grava("ESCOLHA: A próxima batida, Igor\nMARCA: onda preenche com dias feitos sobre a meta\nPECAS: kit:contador | kit:nao-existe\n")
        assert "kit:nao-existe" in motivo(pre())
        grava("ESCOLHA: A próxima batida, Igor\nMARCA: onda preenche com dias feitos sobre a meta\nPECAS:\n- kit:contador=dias entre regas\n- kit:seletor-cor (cor)\n- acervo:bklit/area-chart\n")
        assert "CampoHora" in motivo(pre(t='<input type="time"/>')) and pre(t='<input type="text"/>') is None
        assert pre(pr / "src/Outra.tsx"), "tela sem contrato próprio não pega carona no de outra"
        tela.write_text("const x = 1")
        pre(tela, ferr="Edit")
        r = ev("Stop")["reason"]
        assert all(x in r for x in ("mobile", "desktop", "veredito", "não usa src/onda.tsx")), r
        assert ev("Stop", stop_hook_active=True) is None
        tela.write_text("import { Onda } from './onda'")
        rev = pr / ".impeccable/review"
        rev.mkdir()
        for n in ("hoje-mobile.png", "hoje-desktop.png"):
            (rev / n).write_bytes(b"0" * 4000)
        (rev / "veredito.md").write_text("REPROVADO")
        assert "APROVADO" in ev("Stop")["reason"], "reprovado não fecha a etapa"
        (rev / "veredito.md").write_text("APROVADO")
        assert ev("Stop") is None, ev("Stop")
        conv = pr / "conversa.jsonl"
        fala = lambda quem, txt: json.dumps({"type": quem, "message": {"content": [{"type": "text", "text": txt}]}}) + "\n"
        conv.write_text(fala("user", "cria um app"))
        doc = lambda: ev("PreToolUse", tool_name="Write", transcript_path=str(conv), tool_input={"file_path": str(pr / "PRODUCT.md"), "content": "x"})
        assert not explicou(str(conv)) and "conte o caminho" in motivo(doc()) and doc() is None, "cobra uma vez só"
        conv.write_text(fala("user", "cria um app") + fala("assistant", "entendi " * 20))
        assert explicou(str(conv)) and explicou("")
        (pr / "web").mkdir()
        (pr / "web/package.json").write_text("{}")
        assert raiz_web(pr / "web/src/A.tsx") == pr.resolve()
        for s in ("", "a", "b"):
            arquivo_estado(sid + s).unlink(missing_ok=True)
    print("ok: direção")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1:] == ["teste"]:
        teste()
    else:
        try:
            saida = tratar(json.loads(sys.stdin.buffer.read().decode("utf-8-sig")))
            if saida:
                print(json.dumps(saida))
        except Exception as erro:  # o gancho nunca trava o trabalho
            print("kit web: %r" % erro, file=sys.stderr)
