"""API do RPG. Rodar: uvicorn app.main:app --reload (dentro da pasta api)."""

from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import config, dados, firebase

app = FastAPI(title="E o RPG Vito??")
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ORIGENS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=3600,
)


class PedidoRolagem(BaseModel):
    termos: list[dados.Termo] = Field(min_length=1, max_length=50)
    adv: dados.Vantagem = "normal"
    rotulo: str = Field("Rolagem", max_length=300)
    slot: int = Field(ge=-1, le=99)
    jogador: str = Field("", max_length=200)
    personagem: str = Field("", max_length=200)


@app.get("/api/saude")
def saude() -> dict:
    return {"ok": True}


@app.post("/api/rolagens")
def criar_rolagem(
    pedido: PedidoRolagem, usuario: Annotated[firebase.Usuario, Depends(firebase.usuario_atual)]
) -> dict:
    """Sorteia no servidor e manda para a tela do mestre. "publicada" diz se chegou ao banco."""
    resultado = dados.rolar(pedido.termos, pedido.adv, pedido.rotulo)
    mestre = usuario.papel == "mestre"
    registro = {
        **resultado,
        "servidor": True,
        "slot": -1 if mestre else max(pedido.slot, 0),  # jogador não se passa por mestre
        "jogador": "Mestre" if mestre else pedido.jogador,
        "personagem": pedido.personagem,
    }
    return {**resultado, "servidor": True, "publicada": firebase.gravar("rolagens", registro, usuario)}
