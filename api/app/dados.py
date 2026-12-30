"""Sorteio e soma dos dados. O resultado tem o mesmo formato que o site já usa."""

import secrets
import time
from typing import Annotated, Literal

from pydantic import BaseModel, Field

Vantagem = Literal["normal", "van", "des"]


class Dado(BaseModel):
    tipo: Literal["d"]
    qtd: int = Field(ge=1, le=100)
    faces: int = Field(ge=2, le=1000)
    sinal: Literal[1, -1] = 1


class Modificador(BaseModel):
    tipo: Literal["k"]
    valor: int | Annotated[float, Field(allow_inf_nan=False)]
    rot: str = Field("", max_length=100)


Termo = Annotated[Dado | Modificador, Field(discriminator="tipo")]


def sortear(faces: int) -> int:
    return secrets.randbelow(faces) + 1


def _numero(v: float) -> str:
    return str(int(v)) if v == int(v) else str(v)


def _expressao(termos: list[Termo]) -> str:
    partes = []
    for i, t in enumerate(termos):
        texto = f"{t.qtd}d{t.faces}" if t.tipo == "d" else _numero(abs(t.valor))
        negativo = t.sinal < 0 if t.tipo == "d" else t.valor < 0
        if i == 0:
            partes.append(("-" if negativo else "") + texto)
        else:
            partes.append((" - " if negativo else " + ") + texto)
    return "".join(partes)


def rolar(termos: list[Termo], adv: Vantagem = "normal", rotulo: str = "Rolagem") -> dict:
    dados = [t for t in termos if t.tipo == "d"]
    um_d20 = len(dados) == 1 and dados[0].qtd == 1 and dados[0].faces == 20
    if not um_d20:
        adv = "normal"  # vantagem só existe para um único d20

    grupos, mods, total, nat = [], [], 0, None
    for t in termos:
        if t.tipo == "k":
            if t.valor or t.rot:
                mods.append({"rot": t.rot, "v": t.valor})
            total += t.valor
            continue
        if adv == "normal":
            rol = [{"v": sortear(t.faces), "fora": False} for _ in range(t.qtd)]
        else:
            a, b = sortear(20), sortear(20)
            fica_a = a >= b if adv == "van" else a <= b
            rol = [{"v": a, "fora": not fica_a}, {"v": b, "fora": fica_a}]
        total += t.sinal * sum(r["v"] for r in rol if not r["fora"])
        grupos.append({"qtd": t.qtd, "faces": t.faces, "sinal": t.sinal, "rol": rol})

    if um_d20:
        valor = next(r["v"] for r in grupos[0]["rol"] if not r["fora"])
        nat = {20: "crit", 1: "falha"}.get(valor)

    return {
        "rotulo": rotulo,
        "expr": _expressao(termos),
        "grupos": grupos,
        "mods": mods,
        "total": total,
        "nat": nat,
        "adv": adv,
        "t": int(time.time() * 1000),
    }
