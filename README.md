# E o RPG Vito??

Ficha de personagem, rolador de dados e tela do mestre.

| Pasta | O que é |
|---|---|
| `site/` | A tela, em HTML, CSS e JS. Vai para o Firebase Hosting. |
| `api/` | O servidor, em Python com FastAPI. Sorteia os dados. Vai para o Cloud Run. |

Login e fichas ficam no Firebase (Authentication e Realtime Database). A tela edita a ficha direto no
banco; só a rolagem passa pela API. Sem a API, o site continua funcionando e sorteia no aparelho.

## Rodar no computador

API, no primeiro terminal:

```
cd api
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --reload
```

Site, no segundo terminal:

```
python -m http.server 5000 --bind 127.0.0.1 --directory site
```

Abra http://localhost:5000. Ele usa o banco de verdade: o que você mudar nas fichas vale para a mesa.
A documentação da API fica em http://localhost:8000/docs.

Testes: `cd api` e `.venv\Scripts\python -m pytest`.

## Publicar o site (plano grátis)

```
npx firebase-tools login
npx firebase-tools deploy --only hosting
```

## Publicar a API (precisa do plano Blaze, com cartão)

Com o [gcloud](https://cloud.google.com/sdk/docs/install) instalado:

```
gcloud auth login
gcloud run deploy rpg-vito-api --source api --project rpg-vito-banco --region us-central1 --allow-unauthenticated --max-instances 2
```

`--allow-unauthenticated` deixa o navegador chamar a API; quem confere o login é o código, em
`api/app/firebase.py`. O comando mostra o endereço no fim: coloque-o em `API_URL`, em
`site/js/config.js`, e publique o site de novo.
