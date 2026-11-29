# Kit Web

Direção do começo ao fim de um projeto web, com componentes prontos e referências. Feito para IAs de código (Claude Code; outras
leem o [AGENTS.md](AGENTS.md)). São três partes que também funcionam sozinhas.

| Parte | O que faz | Comando |
| --- | --- | --- |
| **Direção** | conduz e mede o projeto em sete etapas, da ideia ao `DESIGN.md` | `instalar`, `estado` |
| **Componentes** | 15 peças React da casa, 1.399 instaláveis de 7 bibliotecas e o [inventário de 34](INVENTARIO.md), com busca em português | `buscar`, `componentes` |
| **Referências** | bibliotecas, inspiração e skills, com licença e cuidado de venda | `referencias`, `adicionar` |

## Precisa de

- Python 3.9+ (no Windows com o lançador `py`; nos outros, `python3`)
- Git no Windows (o Bash dos ganchos vem com ele)
- Node 22.12+ com npm, para React e Vite
- Chrome, Edge ou Chromium, para as capturas
- Internet na primeira instalação

O `instalar` confere cada item e termina com erro dizendo o que falta.

## Começar um projeto

```bash
git clone https://github.com/Foninhoiuri/Kit-Web.git
python Kit-Web/kitweb.py instalar PASTA_DO_PROJETO          # app, painel, ferramenta
python Kit-Web/kitweb.py instalar PASTA_DO_PROJETO --site   # site de empresa: inclui a skill Taste
```

A pasta precisa existir. Depois:

1. Abra uma **sessão nova** do Claude Code na pasta do projeto (os ganchos só carregam no início) e aceite os ganchos, se ele perguntar.
2. Peça o que quer com as suas palavras. Não precisa citar marca, direção de arte nem método.
3. A IA explica o que entendeu e pergunta sobre produto, símbolo e estrutura antes de escrever a tela.
4. `python Kit-Web/kitweb.py estado PASTA_DO_PROJETO` mostra a etapa e o que falta.

## O que o instalar faz

1. Baixa as skills na versão fixada em `skills.json`: Impeccable, Ponytail, ux-heuristics e, com `--site`, Taste. Baixa também os
   agentes e o motor do Impeccable, conferido por SHA-256.
2. Copia método, componentes, acervo e catálogo para `.claude/kitweb`. O projeto não depende mais desta pasta.
3. Liga os ganchos em `.claude/settings.json` e escreve a orientação em `CLAUDE.md` e `AGENTS.md`, sem tocar no resto deles.
4. Dependências: pasta nova ganha base React + Vite + TypeScript, com os componentes em `src/kit`, e `npm install`. Projeto React
   existente recebe a instalação do que falta, pelo gerenciador que já usa. Projeto sem React não é alterado.
5. Acrescenta ao `.gitignore` o que não vai para o repositório.

Rodar de novo atualiza. Depois de clonar o projeto em outro computador, rode `instalar` outra vez: as skills não são versionadas.

## Passo a passo e pontos de medição

O gancho mede **arquivos do projeto**, nunca o relato da IA. Método completo: [DIRECAO.md](DIRECAO.md).

| Etapa | O que é medido | Quando cobra |
| --- | --- | --- |
| 1 Produto | `PRODUCT.md`: quem usa, quando, para quê | antes da tela |
| 2 Marca | `marca/`: significado, SVG, paleta e o que o símbolo faz em cada estado | antes da tela |
| 3 Estrutura | qual foi escolhida e por quem | antes da tela |
| 4 Contrato | `.impeccable/surfaces/`: dado que o símbolo mostra e peças que existem | antes da tela |
| 5 Construir | campo cru do navegador que a casa já tem é barrado | ao gravar |
| 6 Conferir | capturas de celular e computador, símbolo em uso e veredito `APROVADO` | ao terminar |
| 7 Registrar | `DESIGN.md` | aparece no `estado` |

Ajuste em tela que já existe passa só por 5 e 6. Limites: a trava não julga a qualidade do texto, um script externo escapa dela e
no fim ela cobra uma vez.

## Componentes e referências

```bash
python kitweb.py buscar grafico de area
python kitweb.py componentes --ver hora
python kitweb.py componentes --copiar PASTA/src
python kitweb.py referencias shaders
python kitweb.py referencias --ver magicui   # a ficha e o que a biblioteca tem dentro
python kitweb.py adicionar --id x --nome X --url https://x.dev --categoria componentes --licenca MIT
cd componentes && npm install && npm run dev    # galeria e playground, porta 8660
```

## Manutenção

`python kitweb.py teste` depois de mexer. `python kitweb.py manter` renova o acervo, confere links e avisa skill com versão nova
(não troca sozinho). Skill nova: entrada em `skills.json` com commit exato e licença lida.

## Licenças

Componentes portados de terceiros: [componentes/kit/LICENCAS.md](componentes/kit/LICENCAS.md). No catálogo, `conferir` quer dizer que
ninguém verificou, e parte paga é só referência. A palavra final é a do site oficial.
