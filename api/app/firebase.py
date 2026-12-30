"""Login e banco do Firebase.

A API confere o login de quem chama e grava no banco usando esse mesmo login, então as regras
do banco continuam valendo e o servidor não precisa guardar nenhuma chave secreta.
"""

from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Literal

import httpx
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import config

_cabecalho = HTTPBearer(auto_error=False)
_http = httpx.Client(timeout=5)


@dataclass(frozen=True)
class Usuario:
    papel: Literal["mestre", "jogador"]
    token: str


@lru_cache
def _chaves() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(config.CHAVES_URL, timeout=5)


def chave_do(token: str):
    return _chaves().get_signing_key_from_jwt(token).key


def usuario_atual(
    cred: Annotated[HTTPAuthorizationCredentials | None, Depends(_cabecalho)],
) -> Usuario:
    if cred is None:
        raise HTTPException(401, "Entre na mesa primeiro.")
    token = cred.credentials
    try:
        dados = jwt.decode(
            token,
            chave_do(token),
            algorithms=["RS256"],
            audience=config.PROJETO,
            issuer=f"https://securetoken.google.com/{config.PROJETO}",
            options={"require": ["exp", "iat", "sub"]},
            leeway=10,
        )
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "Não consegui conferir o login agora.")
    except jwt.PyJWTError:
        raise HTTPException(401, "Login inválido ou vencido.")

    papeis = {config.CONTA_MESTRE: "mestre", config.CONTA_MESA: "jogador"}
    papel = papeis.get(dados.get("email"))
    if papel is None:
        raise HTTPException(403, "Esta conta não faz parte da mesa.")
    return Usuario(papel=papel, token=token)


def gravar(caminho: str, corpo: dict, usuario: Usuario) -> bool:
    """Acrescenta um registro no banco. Devolve False se o banco recusou ou não respondeu."""
    try:
        r = _http.post(f"{config.BANCO_URL}/{caminho}.json", params={"auth": usuario.token}, json=corpo)
    except httpx.HTTPError:
        return False
    return r.is_success
