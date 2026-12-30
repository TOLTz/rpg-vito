/* ============================ nuvem (Firebase via REST) ============================ */
const kFichaT = s => 'rpgvito.fichaT.' + s;
const K_MESTRE = 'rpgvito.mestre', K_MESTRE_T = 'rpgvito.mestreT';
let papel = 'jogador';
let mestreEdita = false; // mestre com a ficha de um jogador aberta: papel vira 'jogador', o login continua o do mestre
const nuvem = {
  cred: null, online: false,
  ativo: () => !!(FIREBASE.apiKey && FIREBASE.databaseURL),
  ligado() { return this.ativo() && !!this.cred; },
  async entrar(email, senha) {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: senha, returnSecureToken: true }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || 'auth'); e.auth = true; throw e; }
    return { idToken: j.idToken, refresh: j.refreshToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000, email };
  },
  async token() {
    const c = this.cred; if (!c) throw new Error('sem-login');
    if (c.idToken && Date.now() < c.exp - 60000) return c.idToken;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(c.refresh) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || 'refresh'); e.auth = r.status >= 400 && r.status < 500; throw e; }
    c.idToken = j.id_token; c.refresh = j.refresh_token; c.exp = Date.now() + (+j.expires_in || 3600) * 1000;
    salvarSessao(); return c.idToken;
  },
  async req(metodo, caminho, corpo, query = '') {
    const t = await this.token();
    const base = FIREBASE.databaseURL.replace(/\/+$/, '');
    const r = await fetch(`${base}/${caminho}.json?auth=${encodeURIComponent(t)}${query}`, {
      method: metodo, headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : undefined, body: corpo !== undefined ? JSON.stringify(corpo) : undefined });
    if (!r.ok) { const e = new Error('db ' + r.status); e.status = r.status; throw e; }
    this.marcar(true);
    return r.status === 204 ? null : r.json();
  },
  marcar(on) { if (this.online !== on) { this.online = on; atualizarIndicadorNuvem(); } }
};
const hashPapel = p => hashTxt(p === 'mestre' ? 'm' + SENHA_MESTRE : 'j' + SENHA);
function salvarSessao() { const p = mestreEdita ? 'mestre' : papel; store.set(K_SESSAO, { papel: p, slot: mestreEdita ? null : slot, h: hashPapel(p), cred: nuvem.cred }); }
let ultimoAviso401 = 0;
function tratarErroNuvem(e) {
  console.warn('nuvem:', e);
  if (e && e.auth && nuvem.cred) { toast('Sua sessão expirou ou a senha mudou. Entre de novo.', 'erro'); sair(); return; }
  if (e && (e.status === 401 || e.status === 403)) { if (Date.now() - ultimoAviso401 > 60000) { ultimoAviso401 = Date.now(); toast('O Firebase recusou o acesso: confira as regras do banco.', 'erro'); } return; }
  nuvem.marcar(false);
}
function atualizarIndicadorNuvem() {
  const l = $('#feedLive');
  if (l) { const on = nuvem.ligado() && nuvem.online; l.classList.toggle('on', on); $('span', l).textContent = !nuvem.ativo() ? 'Local' : on ? 'Ao vivo' : 'Offline'; }
  if (!saveT && !syncT) estadoSalvo(null);
}
let syncT = null;
function agendarNuvem() {
  if (!nuvem.ligado()) return;
  clearTimeout(syncT); syncT = setTimeout(papel === 'mestre' ? enviarMestre : sincronizar, 1200);
}
/* Cada ficha aberta guarda a última versão vista na nuvem (base). Só os campos diferentes da base são
   enviados e só os que não mudaram aqui são trazidos, então mestre e jogador podem mexer na mesma ficha. */
const CHAVES = Object.keys(fichaVazia());
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), copiar = o => JSON.parse(JSON.stringify(o));
let aberta = null, timerFicha = null;
function abrirSinc(i) {
  aberta = { slot: i, base: copiar(ficha), t: store.get(kFichaT(i), 0), pronta: false, fila: null };
  clearInterval(timerFicha); timerFicha = setInterval(() => { if (!document.hidden) sincronizar(); }, 5000);
}
function fecharSinc() { clearInterval(timerFicha); timerFicha = null; aberta = null; }
const camposSujos = S => S.base ? CHAVES.filter(k => !igual(ficha[k], S.base[k])) : store.get(kFichaT(S.slot), 0) ? CHAVES : [];
// a data sempre avança em relação à última vista, mesmo com o relógio de um aparelho atrasado
const novaData = t => Math.max(Date.now(), t + 1);
async function puxarNuvem(S) {
  const t = num(await nuvem.req('GET', `fichas/${S.slot}/t`), 0);
  if (S !== aberta || (S.pronta && t === S.t)) return;
  const rem = t ? await nuvem.req('GET', `fichas/${S.slot}`) : null;
  if (S !== aberta) return;
  if (!rem || !rem.ficha) { S.base = null; S.t = 0; S.pronta = true; return; }
  const nova = normalizar(rem.ficha), rt = num(rem.t, 0), primeira = !S.pronta;
  if (primeira && rt < S.t) { S.base = nova; S.t = rt; S.pronta = true; return; } // edições feitas sem internet: a daqui vale
  const sujos = new Set(camposSujos(S)), mudou = CHAVES.filter(k => !sujos.has(k) && !igual(ficha[k], nova[k]));
  S.base = copiar(nova); S.t = rt; S.pronta = true;
  if (!mudou.length) return;
  for (const k of mudou) ficha[k] = nova[k];
  if (store.set(kFicha(S.slot), ficha)) store.set(kFichaT(S.slot), sujos.size ? novaData(rt) : rt);
  renderCampos(mudou);
  if (!mestreEdita) toast(primeira ? 'Ficha sincronizada da nuvem.' : 'Sua ficha foi atualizada.', 'ok');
}
async function empurrarNuvem(S) {
  if (!S || S !== aberta || !S.pronta || !nuvem.ligado()) return;
  const sujos = camposSujos(S); if (!sujos.length) return;
  const t = novaData(S.t), corpo = { t, jogador: nomeJog(S.slot, ficha) }, enviado = {};
  for (const k of sujos) corpo['ficha/' + k] = enviado[k] = copiar(ficha[k]);
  await nuvem.req('PATCH', `fichas/${S.slot}`, corpo, '&print=silent');
  S.base = Object.assign(S.base || {}, enviado); S.t = t;
  if (S === aberta && !saveT && !camposSujos(S).length) store.set(kFichaT(S.slot), t);
}
// uma sincronização por vez em cada ficha
function sincronizar() {
  clearTimeout(syncT); syncT = null;
  const S = aberta; if (!S || !nuvem.ligado()) return Promise.resolve();
  if (S.fila) { S.repetir = true; return S.fila; }
  S.fila = (async () => {
    try {
      do { S.repetir = false; await puxarNuvem(S); await empurrarNuvem(S); } while (S.repetir && S === aberta);
      if (S === aberta && !saveT && !syncT) estadoSalvo(null);
    } catch (e) { if (S === aberta) { tratarErroNuvem(e); if (S === aberta) estadoSalvo('local'); } }
    finally { S.fila = null; }
  })();
  return S.fila;
}
// redesenha só o que veio de fora, sem tirar o cursor de onde a pessoa está
function renderCampos(ks) {
  const foco = document.activeElement && document.activeElement.id;
  for (const k of ks) {
    const el = $(`[data-f="${k}"]`); if (el) { el.value = ficha[k]; if (el.tagName === 'TEXTAREA' && el.classList.contains('inp')) autoAltura(el); }
    if (LISTAS[k]) renderLista(k);
  }
  if (ks.includes('foto')) renderFoto();
  if (ks.includes('condicoes')) renderConds();
  if (ks.includes('atributos')) { renderAtributos(); montarSelectAttr(); renderLista('pericias'); }
  atualizarVitais(); atualizarCA(); atualizarCabecalho();
  if (foco && document.activeElement === document.body) { const el = document.getElementById(foco); if (el) el.focus({ preventScroll: true }); }
}
function normRolagem(r) {
  r = r && typeof r === 'object' ? r : {};
  const grupos = (Array.isArray(r.grupos) ? r.grupos : Object.values(r.grupos || {})).filter(Boolean).map(g => ({ qtd: num(g.qtd, 1), faces: num(g.faces, 20), sinal: num(g.sinal, 1) || 1, rol: (Array.isArray(g.rol) ? g.rol : Object.values(g.rol || {})).filter(Boolean).map(x => ({ v: num(x.v, 0), fora: !!x.fora })) }));
  const mods = (Array.isArray(r.mods) ? r.mods : Object.values(r.mods || {})).filter(Boolean).map(m => ({ rot: str(m.rot), v: num(m.v, 0) }));
  return { ...r, rotulo: str(r.rotulo), grupos, mods, total: num(r.total, 0), nat: r.nat === 'crit' || r.nat === 'falha' ? r.nat : null, adv: r.adv || 'normal', t: num(r.t, 0) };
}
function autorRolagem() {
  const m = papel === 'mestre' || mestreEdita;
  return { slot: m ? -1 : slot, jogador: m ? 'Mestre' : nomeJog(slot, ficha), personagem: papel === 'mestre' ? '' : ficha.nome };
}
function publicarRolagem(r) {
  if (!nuvem.ligado() || r.publicada) return;
  nuvem.req('POST', 'rolagens', { ...r, ...autorRolagem() }).catch(tratarErroNuvem);
}
async function pedirRolagem(termos, adv, rotulo) {
  const a = autorRolagem(), corpo = { termos, adv, rotulo: rotulo.slice(0, 300), slot: a.slot, jogador: a.jogador.slice(0, 200), personagem: a.personagem.slice(0, 200) };
  const r = await fetch(`${API_URL}/api/rolagens`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await nuvem.token()}` },
    body: JSON.stringify(corpo), signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('api ' + r.status);
  return r.json();
}
