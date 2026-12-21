# Classicista · Ferramentas

Treino de ouvido, treino de leitura, mapa do braço, ciclo de quintas, dicionários de acordes e de
escalas, afinador e metrônomo. HTML, CSS e JavaScript puros: sem login, sem dependências e sem build.

## Abrir

Os módulos JavaScript precisam de um servidor (qualquer um de arquivos estáticos):

```bash
cd Tools
python3 -m http.server 8000   # http://localhost:8000
```

Na publicação, use HTTPS: fora de `localhost`, o navegador só libera o microfone (afinador e treino de
leitura) em páginas seguras.

## Organização

- `*.html`: uma página por ferramenta; `index.html` é a lista.
- `css/`: `tokens.css` (cores claras e escuras, medidas, tipografia), `theme.css` (desenho do tema) e as
  peças. A ordem dos `<link>` importa.
- `js/view.js`: camada de tela (templates `html`, `useState`, `useEffect`…), explicada no topo do arquivo.
- `js/pages/`: uma tela por página. `js/components/`: peças de interface. `js/app/`: estrutura comum,
  endereços, preferências e microfone.
- `js/lib/` e `js/data/`: áudio, sorteio e correção dos treinos, teoria musical. Sem interface.
- `js/i18n/`: textos em português, inglês, espanhol, alemão e italiano (mesmas chaves nos cinco).

- `manifests/`: um manifest do PWA por idioma, trocado em `js/app/settings.js` junto com a interface. O `id`
  é o mesmo nos cinco: para o navegador, é um app só.
- `sw.js`: service worker, com a cópia do app para uso offline.

## Instalar e usar offline

Depois da primeira visita (em HTTPS ou `localhost`), o app inteiro funciona sem internet e pode ser
instalado. Com rede, as páginas vêm sempre do servidor; a cópia offline só entra quando a rede falha ou
demora.

**A cada publicação**, em `sw.js`:

1. mude `VERSION`, para os aparelhos baixarem uma cópia offline nova;
2. mantenha `FILES` em dia ao criar, renomear ou remover arquivos. Arquivo a menos na lista não abre
   offline; arquivo na lista que não existe impede a atualização da cópia.

Ao mudar nome ou descrição de ferramenta em `js/i18n/`, atualize também o manifest daquele idioma.

Preferências, ajustes e recordes ficam no navegador (`localStorage`, chaves `classicista-tools:*`).
