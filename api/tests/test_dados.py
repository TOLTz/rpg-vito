import pytest
from pydantic import TypeAdapter, ValidationError

from app import dados
from app.dados import Dado, Modificador, Termo

D20 = Dado(tipo="d", qtd=1, faces=20)


def sorteios(monkeypatch, *valores):
    fila = iter(valores)
    monkeypatch.setattr(dados, "sortear", lambda faces: next(fila))


def test_sorteio_cobre_todas_as_faces():
    assert {dados.sortear(6) for _ in range(2000)} == {1, 2, 3, 4, 5, 6}


def test_soma_dados_e_modificadores(monkeypatch):
    sorteios(monkeypatch, 3, 5, 2)
    r = dados.rolar([
        Dado(tipo="d", qtd=2, faces=6),
        Dado(tipo="d", qtd=1, faces=4, sinal=-1),
        Modificador(tipo="k", valor=3, rot="mod."),
    ])
    assert (r["total"], r["expr"], r["nat"]) == (9, "2d6 - 1d4 + 3", None)
    assert r["mods"] == [{"rot": "mod.", "v": 3}]


@pytest.mark.parametrize("adv, total, fora", [("van", 15, [True, False]), ("des", 4, [False, True])])
def test_vantagem_e_desvantagem(monkeypatch, adv, total, fora):
    sorteios(monkeypatch, 4, 15)
    r = dados.rolar([D20], adv)
    assert (r["total"], r["adv"]) == (total, adv)
    assert [x["fora"] for x in r["grupos"][0]["rol"]] == fora


@pytest.mark.parametrize("valor, nat", [(20, "crit"), (1, "falha"), (10, None)])
def test_natural_ignora_modificador(monkeypatch, valor, nat):
    sorteios(monkeypatch, valor)
    assert dados.rolar([D20, Modificador(tipo="k", valor=10)])["nat"] == nat


def test_vantagem_nao_vale_para_outros_dados(monkeypatch):
    sorteios(monkeypatch, 5)
    assert dados.rolar([Dado(tipo="d", qtd=1, faces=8)], "van")["adv"] == "normal"


@pytest.mark.parametrize("ruim", [
    {"tipo": "d", "qtd": 101, "faces": 6},
    {"tipo": "d", "qtd": 1, "faces": 1},
    {"tipo": "d", "qtd": 1, "faces": 6, "sinal": 5},
    {"tipo": "x"},
])
def test_recusa_termos_invalidos(ruim):
    with pytest.raises(ValidationError):
        TypeAdapter(Termo).validate_python(ruim)
