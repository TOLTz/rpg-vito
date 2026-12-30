"""Configuração por variáveis de ambiente. Nada aqui é segredo."""

import os

PROJETO = os.getenv("FIREBASE_PROJETO", "rpg-vito-banco")
BANCO_URL = os.getenv("FIREBASE_BANCO", "https://rpg-vito-banco-default-rtdb.firebaseio.com").rstrip("/")
CONTA_MESA = os.getenv("CONTA_MESA", "mesa@rpgvito.app")
CONTA_MESTRE = os.getenv("CONTA_MESTRE", "mestre@rpgvito.app")

# chaves públicas do Google que assinam os logins do Firebase
CHAVES_URL = os.getenv(
    "FIREBASE_CHAVES",
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
)

# sites que podem chamar a API pelo navegador, separados por vírgula
ORIGENS = [
    o.strip()
    for o in os.getenv(
        "ORIGENS",
        "https://rpg-vito-banco.web.app,https://rpg-vito-banco.firebaseapp.com,"
        "https://toltz.github.io,http://localhost:5000,http://localhost:8080",
    ).split(",")
    if o.strip()
]
