/* ============================ login ============================ */
function mostrarPortao() {
  $('#app').hidden = true; $('#slots').hidden = true;
  const g = $('#gate'); g.hidden = false; g.classList.remove('aberto', 'sumindo');
  $('#gateSenha').value = ''; $('#gateErro').textContent = '';
  setTimeout(() => $('#gateSenha').focus(), 50);
}
const slotsFichas = {};
function mostrarSlots() {
  $('#app').hidden = true; $('#gate').hidden = true;
  const romanos = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const desenhar = remotas => {
    $('#slotGrid').innerHTML = JOGADORES.map((_, i) => {
      const f = (remotas && remotas[i]) || store.get(kFicha(i), null);
      slotsFichas[i] = f;
      const jog = f && str(f.jogador).trim(), pers = f && [str(f.nome).trim(), str(f.classe).trim()].filter(Boolean).join(' · ');
      const titulo = jog || (pers ? nomeJog(i, f) : 'Assento livre');
      const sub = pers || (jog ? 'Personagem sem nome' : 'Toque para sentar');
      return `<button class="slot" type="button" data-slot="${i}"><span class="seal" aria-hidden="true">${romanos[i] || i + 1}</span><b>${esc(titulo)}</b><span>${esc(sub)}</span></button>`;
    }).join('');
  };
  desenhar(null);
  $('#slots').hidden = false;
  const p = $('#slotGrid .slot'); if (p) p.focus({ preventScroll: true });
  if (nuvem.ligado()) nuvem.req('GET', 'fichas').then(d => {
    if ($('#slots').hidden) return;
    const rem = {}; for (const [k, v] of Object.entries(d || {})) if (v && v.ficha) rem[k] = v.ficha;
    desenhar(rem);
  }).catch(tratarErroNuvem);
}
// lugar sem nome de jogador: pergunta quem está sentando antes de abrir a ficha
async function sentar(i) {
  const f = slotsFichas[i];
  if (f && str(f.jogador).trim()) { entrar(i); return; }
  const r = await pedirAssento(f);
  if (!r) { const b = $(`#slotGrid [data-slot="${i}"]`); if (b) b.focus(); return; }
  entrar(i);
  ficha.jogador = r.jogador; if (r.nome) ficha.nome = r.nome;
  salvarAgora(); renderFicha();
}
function pararMestre() { clearInterval(timerMestre); timerMestre = null; document.body.classList.remove('mestre'); }
function descarregar() {
  if (saveT) salvarAgora();
  if (saveMT) salvarMestreAgora();
  if (papel === 'mestre') return syncT ? enviarMestre() : undefined;
  clearTimeout(syncT); syncT = null;
  return empurrarNuvem(aberta).catch(tratarErroNuvem);
}
function entrar(i, comoMestre = false) {
  pararMestre(); fecharSinc();
  papel = 'jogador'; slot = i; mestreEdita = comoMestre;
  $('#barraMestre').hidden = !comoMestre; $('#btnTrocar').hidden = comoMestre;
  ficha = normalizar(store.get(kFicha(i), null));
  hist = (store.get(kHistAtual(), []) || []).filter(r => r && Array.isArray(r.grupos)).slice(0, 30);
  salvarSessao();
  $('#gate').hidden = true; $('#slots').hidden = true; $('#app').hidden = false;
  renderFicha(); renderHist(); estadoSalvo(null);
  $('#stage').innerHTML = '<div class="stage-idle">Os dados aguardam o seu destino...</div>'; $('#stage').classList.remove('crit', 'falha');
  irAba(comoMestre ? 'status' : store.get(K_ABA, 'status'));
  window.scrollTo(0, 0);
  abrirSinc(i); sincronizar();
}
// o mestre abre a ficha sempre a partir da versão da nuvem, nunca de uma cópia velha deste aparelho
async function abrirFichaMestre(i) {
  if (nuvem.ligado()) {
    let rem;
    try { rem = await nuvem.req('GET', `fichas/${i}`); }
    catch (e) { tratarErroNuvem(e); if (papel === 'mestre') toast('Não consegui abrir a ficha. Verifique a internet.', 'erro'); return; }
    if (papel !== 'mestre') return;
    if (!rem || !rem.ficha) { toast('Esta ficha ainda não está na nuvem.', 'erro'); return; }
    if (!store.set(kFicha(i), normalizar(rem.ficha))) { toast('Sem espaço neste aparelho para abrir a ficha.', 'erro'); return; }
    store.set(kFichaT(i), num(rem.t, 0));
  }
  descarregar(); clearTimeout(syncT); syncT = null;
  entrar(i, true);
}
async function voltarAoMestre() {
  const b = $('#btnVoltarMestre'), S = aberta; b.disabled = true;
  try { await Promise.race([descarregar(), dormir(2500)]); } finally { b.disabled = false; }
  if (!mestreEdita || aberta !== S) return;
  fecharMenu(); fecharPainel();
  store.set(K_ABA + '.m', 'm-jogadores'); entrarMestre();
}
function fecharEdicao() { fecharSinc(); mestreEdita = false; $('#barraMestre').hidden = true; $('#btnTrocar').hidden = false; }
function sair() {
  descarregar(); fecharEdicao();
  fecharMenu(); fecharPainel(); pararMestre();
  store.del(K_SESSAO); slot = null; papel = 'jogador'; nuvem.cred = null; nuvem.online = false;
  mostrarPortao();
}
function trocarJogador() {
  descarregar(); fecharEdicao();
  fecharMenu(); fecharPainel();
  slot = null; salvarSessao();
  mostrarSlots();
}
async function resetarFicha() {
  fecharMenu();
  const ok = await confirmar('Resetar ficha', `Apagar TODOS os dados da ficha de ${nomeJog(slot, ficha)} (atributos, itens, magias, lore, notas...)? Isso não pode ser desfeito. Se quiser um backup, cancele e exporte o PDF antes.`, 'Apagar tudo');
  if (!ok) return;
  ficha = fichaVazia(); salvarAgora(); renderFicha();
  toast('Ficha resetada. Uma página em branco para uma nova lenda.', 'ok');
}
function fecharMenu() { $('#acoes').classList.remove('aberto'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
