/* =====================================================================
   CONFIGURAÇÃO DA MESA — edite apenas este bloco.
   ===================================================================== */
const TITULO_CAMPANHA = "E o RPG Vito??";   // nome da campanha (portão, cabeçalho e PDF)

/* FIREBASE (opcional): sincroniza fichas e manda as rolagens para a tela do mestre.
   Com apiKey e databaseURL preenchidos, as senhas passam a ser as das contas
   criadas no Firebase (Authentication) e as constantes SENHA abaixo são ignoradas.
   A apiKey NÃO é segredo: quem protege os dados são as regras do banco. */
const FIREBASE = {
  apiKey: "AIzaSyAfE9Wy8Jtsfq2ipUhRpxge9BK3oSY1MLs",
  databaseURL: "https://rpg-vito-banco-default-rtdb.firebaseio.com",
  contaMesa: "mesa@rpgvito.app",         // e-mail da conta dos jogadores
  contaMestre: "mestre@rpgvito.app"      // e-mail da conta do mestre
};

/* Servidor em Python que sorteia os dados. Vazio: cada aparelho sorteia o seu.
   Depois de publicar a API, coloque o endereço dela no lugar do último "". */
const API_URL = location.hostname === "localhost" ? "http://localhost:8000" : "";

/* Senhas usadas SÓ enquanto o Firebase estiver vazio. Depois de configurá-lo, troque por "". */
const SENHA = "";                                 // senha dos jogadores (sem Firebase)
const SENHA_MESTRE = "";                          // senha do mestre (sem Firebase)

const JOGADORES = [                               // nomes dos 12 lugares
  "Jogador 1",
  "Jogador 2",
  "Jogador 3",
  "Jogador 4",
  "Jogador 5",
  "Jogador 6",
  "Jogador 7",
  "Jogador 8",
  "Jogador 9",
  "Jogador 10",
  "Jogador 11",
  "Jogador 12"
];
/* ===================================================================== */
