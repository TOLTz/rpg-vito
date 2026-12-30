import time

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import config, firebase
from app.main import app

CHAVE = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OUTRA = rsa.generate_private_key(public_exponent=65537, key_size=2048)
PEDIDO = {"termos": [{"tipo": "d", "qtd": 1, "faces": 20}], "slot": 2, "jogador": "Ana", "personagem": "Elara"}


def token(email=config.CONTA_MESA, chave=CHAVE, **mais):
    agora = int(time.time())
    dados = {"sub": "u1", "email": email, "aud": config.PROJETO, "iat": agora, "exp": agora + 3600,
             "iss": f"https://securetoken.google.com/{config.PROJETO}", **mais}
    return jwt.encode(dados, chave, algorithm="RS256")


@pytest.fixture
def gravados(monkeypatch):
    lista = []
    monkeypatch.setattr(firebase, "chave_do", lambda t: CHAVE.public_key())
    monkeypatch.setattr(firebase, "gravar", lambda c, corpo, u: lista.append((c, corpo)) or True)
    return lista


def pedir(tok=None, **mudancas):
    cab = {"Authorization": f"Bearer {tok}"} if tok else {}
    return TestClient(app).post("/api/rolagens", json={**PEDIDO, **mudancas}, headers=cab)


def test_saude():
    assert TestClient(app).get("/api/saude").json() == {"ok": True}


def test_jogador_rola_e_o_mestre_recebe_o_mesmo_resultado(gravados):
    r = pedir(token())
    assert r.status_code == 200 and r.json()["publicada"]
    caminho, reg = gravados[0]
    assert caminho == "rolagens"
    assert (reg["total"], reg["slot"], reg["jogador"], reg["personagem"]) == (r.json()["total"], 2, "Ana", "Elara")


def test_jogador_nao_se_passa_por_mestre(gravados):
    pedir(token(), slot=-1)
    assert gravados[0][1]["slot"] == 0


def test_rolagem_do_mestre_sai_como_mestre(gravados):
    pedir(token(config.CONTA_MESTRE), slot=2, jogador="Ana")
    assert (gravados[0][1]["slot"], gravados[0][1]["jogador"]) == (-1, "Mestre")


@pytest.mark.parametrize("tok, codigo", [
    (None, 401),
    ("lixo", 401),
    (token(chave=OUTRA), 401),
    (token(exp=int(time.time()) - 60), 401),
    (token(aud="outro-projeto"), 401),
    (token(iss="https://exemplo.com"), 401),
    (token("intruso@exemplo.com"), 403),
])
def test_recusa_login_ruim(gravados, tok, codigo):
    assert pedir(tok).status_code == codigo
    assert gravados == []


@pytest.mark.parametrize("ruim", [
    {"termos": []}, {"adv": "sempre20"}, {"termos": [{"tipo": "d", "qtd": 9999, "faces": 6}]},
])
def test_recusa_pedido_ruim(gravados, ruim):
    assert pedir(token(), **ruim).status_code == 422


@pytest.mark.parametrize("resposta, esperado", [(200, True), (401, False), (None, False)])
def test_gravar_avisa_quando_o_banco_falha(monkeypatch, resposta, esperado):
    def responder(req):
        if resposta is None:
            raise httpx.ConnectError("sem rede")
        assert req.url.params["auth"] == "tok" and req.url.path == "/rolagens.json"
        return httpx.Response(resposta, json={})

    monkeypatch.setattr(firebase, "_http", httpx.Client(transport=httpx.MockTransport(responder)))
    assert firebase.gravar("rolagens", {"a": 1}, firebase.Usuario("jogador", "tok")) is esperado


def test_cors_so_para_os_sites_da_mesa():
    def origem(o):
        return TestClient(app).get("/api/saude", headers={"Origin": o}).headers.get("access-control-allow-origin")

    assert origem("https://rpg-vito-banco.web.app") == "https://rpg-vito-banco.web.app"
    assert origem("https://exemplo.com") is None
