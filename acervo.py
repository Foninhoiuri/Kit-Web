"""Acervo do Kit Web: componente por componente das bibliotecas do catálogo, lido dos registros públicos delas.

Guarda só o índice (nome, descrição, como instalar) em acervo.json, nunca o código. HextaUI fica de fora: o acesso ao
site foi recusado em 28/11/2026.
"""
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parent / "acervo.json"
# id no catálogo -> (registro, endereço de um componente)
REGISTROS = {
    "shadcn-ui": ("https://ui.shadcn.com/r/index.json", "{n}"),
    "magicui": ("https://magicui.design/r/registry.json", "https://magicui.design/r/{n}.json"),
    "kokonutui": ("https://kokonutui.com/r/registry.json", "https://kokonutui.com/r/{n}.json"),
    "bklit": ("https://bklit.com/r/registry.json", "https://bklit.com/r/{n}.json"),
    "cult-ui": ("https://www.cult-ui.com/r/registry.json", "https://www.cult-ui.com/r/{n}.json"),
    "reactbits": ("https://reactbits.dev/r/registry.json", "https://reactbits.dev/r/{n}.json"),
    "aceternity": ("https://ui.aceternity.com/registry/registry.json", "https://ui.aceternity.com/registry/{n}.json"),
}
# o que a pessoa diz em português -> o que os registros dizem em inglês
SINONIMOS = {
    "abas": "tabs", "animado": "animated", "arrastar": "drag", "arvore": "tree", "aviso": "alert toast", "barra": "bar",
    "botao": "button", "busca": "search combobox command", "calendario": "calendar", "cartao": "card", "carregando": "loader spinner skeleton",
    "carrinho": "cart", "carrossel": "carousel", "contador": "counter number stepper", "cor": "color", "data": "date calendar",
    "deslizante": "slider", "fundo": "background", "gaveta": "drawer sheet", "grade": "grid bento", "grafico": "chart", "imagem": "image",
    "interruptor": "switch toggle", "lateral": "sidebar", "linha": "line", "lista": "list", "login": "login auth", "mapa": "map",
    "menu": "menu dropdown", "moeda": "currency", "navegacao": "navbar navigation", "notificacao": "notification toast", "numero": "number",
    "preco": "pricing", "progresso": "progress", "rosca": "ring pie donut", "rodape": "footer", "selecao": "select", "senha": "password",
    "tabela": "table", "texto": "text", "upload": "upload file", "vidro": "glass", "video": "video", "conversa": "chat message", "kanban": "kanban board",
}


def plano(t):
    return unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()


def partes(t):
    return set(re.findall(r"[a-z0-9]+", plano(re.sub(r"([a-z])([A-Z])", r"\1 \2", t))))


def ler():
    return json.loads(ARQUIVO.read_text(encoding="utf-8")) if ARQUIVO.is_file() else {"itens": []}


def filtrar_registro(lib, bruto):
    """Só o que se usa na tela; as variantes JS/TS do React Bits viram uma (TypeScript com CSS)."""
    vistos = {}
    for i in bruto:
        nome = i.get("name", "")
        if i.get("type") not in ("registry:ui", "registry:component", "registry:block") or not nome or re.search(r"(^|-)(demo|example|preview)s?(-|$|\d)", nome):
            continue
        base = re.sub(r"-(JS|TS)-(CSS|TW)$", "", nome)
        if lib == "reactbits" and base != nome and not nome.endswith("-TS-CSS"):
            continue
        vistos[base] = {"id": "%s/%s" % (lib, base), "nome": nome, "resumo": (i.get("description") or i.get("title") or "")[:160]}
    return list(vistos.values())


def atualizar():
    """Uma biblioteca fora do ar mantém o que já estava indexado dela."""
    antigo, itens = ler()["itens"], []
    for lib, (url, _) in REGISTROS.items():
        try:
            pedido = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 KitWeb"})
            j = json.load(urllib.request.urlopen(pedido, timeout=30))
            novos = filtrar_registro(lib, j if isinstance(j, list) else j["items"])
        except (OSError, ValueError, KeyError) as e:
            novos = [i for i in antigo if i["id"].startswith(lib + "/")]
            print("! %s não respondeu (%s); mantidos %d" % (lib, e, len(novos)))
        print("%s: %d" % (lib, len(novos)))
        itens += novos
    ARQUIVO.write_text(json.dumps({"itens": itens}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8", newline="\n")
    print("acervo: %d componentes" % len(itens))


def buscar(texto, n=12):
    grupos = [{p} | set(SINONIMOS.get(p, "").split()) for p in partes(texto) if len(p) > 2]
    achados = []
    for i in ler()["itens"]:
        nome, resumo = partes(i["id"].split("/", 1)[1]), partes(i["resumo"])
        pontos = sum(3 if g & nome else 1 if g & resumo else 0 for g in grupos)
        if pontos:
            achados.append((-pontos, len(nome), i["id"], i))
    return [a[3] for a in sorted(achados, key=lambda a: a[:3])[:n]]


def buscar_inventario(texto, catalogo, n=8):
    """Peças das bibliotecas sem registro público (as com registro já saem em `buscar`): (biblioteca, grupo, peça)."""
    extra = {k: set(v) for k, v in catalogo.get("sinonimos", {}).items() if isinstance(v, list)}
    grupos = [{p} | set(SINONIMOS.get(p, "").split()) | extra.get(p, set()) for p in partes(texto) if len(p) > 2]
    achados = []
    for lib in catalogo["itens"]:
        arq = ARQUIVO.parent / "inventario" / (lib["id"] + ".json")
        if lib["id"] in REGISTROS or not arq.is_file():
            continue
        for g in json.loads(arq.read_text(encoding="utf-8"))["grupos"]:
            do_grupo = partes(g["nome"])
            for x in g["itens"]:
                nome = partes(x["nome"])
                pontos = sum(3 if s & nome else 1 if s & do_grupo else 0 for s in grupos)
                if pontos >= 3:
                    pago = x.get("pro") is True or lib["acesso"] == "pago"
                    achados.append((-pontos, pago, len(nome), lib["id"], x["nome"], lib, g["nome"], x))
    vistas, saida = {}, []
    for a in sorted(achados, key=lambda a: a[:5]):  # no máximo duas por biblioteca, para mostrar opções diferentes
        vistas[a[3]] = vistas.get(a[3], 0) + 1
        if vistas[a[3]] <= 2:
            saida.append(a[5:])
    return saida[:n]


def total_inventario():
    return len(list((ARQUIVO.parent / "inventario").glob("*.json")))


def instalar(i):
    lib = i["id"].split("/")[0]
    return "npx shadcn@latest add " + REGISTROS[lib][1].format(n=i["nome"])
