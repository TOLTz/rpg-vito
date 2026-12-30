/* ============================ modelo ============================ */
const ATRIBUTOS_PADRAO = ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma'];
const modDe = v => Math.floor((v - 10) / 2);
function fichaVazia() {
  return {
    jogador: '', foto: '', nome: '', classe: '', raca: '', nivel: 1,
    pv: 10, pvMax: 10, mana: 5, manaMax: 5, san: 10, sanMax: 10, ca: 10, deslocamento: '9 m',
    atributos: ATRIBUTOS_PADRAO.map(n => ({ nome: n, valor: 10, mod: 0, modManual: false })),
    condicoes: [], pericias: [],
    itens: [], armaduras: [], magias: [], ataques: [], lore: '', notas: ''
  };
}
const CONDICOES = ['Agarrado', 'Amedrontado', 'Atordoado', 'Caído', 'Cego', 'Enfeitiçado', 'Envenenado', 'Exausto', 'Impedido', 'Incapacitado', 'Inconsciente', 'Invisível', 'Paralisado', 'Petrificado', 'Sangrando', 'Surdo'];
const TIPOS_DANO = [
  ['Físico', ['Cortante', 'Perfurante', 'Concussão']],
  ['Elemental / mágico', ['Fogo', 'Frio', 'Elétrico', 'Ácido', 'Veneno', 'Trovão', 'Necrótico', 'Radiante', 'Psíquico', 'Energia']]
];
const ehNum = c => c.t === 'num' || c.t === 'mod';
const LISTAS = {
  pericias: { add: 'perícia', vazio: 'Nenhuma perícia. Monte a lista do seu sistema: Atletismo, Furtividade, Percepção...', acoes: 'pericia', campos: [
    { k: 'nome', rot: 'Perícia', w: 'w6 dw3', ph: 'Percepção' },
    { k: 'atributo', rot: 'Atributo', w: 'w3 dw2', t: 'sel', opcoes: () => ficha.atributos.map(a => a.nome).filter(Boolean) },
    { k: 'bonus', rot: 'Bônus', w: 'w3 dw1', t: 'mod', def: 0 },
    { k: 'desc', rot: 'Descrição', w: 'w6', t: 'area', ph: 'Quando usar, vantagens, observações...' } ] },
  itens: { add: 'item', vazio: 'A bolsa está vazia. Nem um pedaço de pão duro...', campos: [
    { k: 'nome', rot: 'Nome', w: 'w4', ph: 'Corda de cânhamo (15 m)' },
    { k: 'qtd', rot: 'Qtd.', w: 'w2', t: 'num', def: 1 },
    { k: 'desc', rot: 'Descrição', w: 'w6', t: 'area', ph: 'Para que serve, de onde veio...' } ] },
  armaduras: { add: 'peça', vazio: 'Nenhuma proteção. Que os deuses tenham piedade.', campos: [
    { k: 'nome', rot: 'Nome', w: 'w4 dw3', ph: 'Cota de malha' },
    { k: 'ca', rot: 'Bônus CA', w: 'w2 dw1', t: 'mod', def: 0 },
    { k: 'slot', rot: 'Slot', w: 'w3 dw3', ph: 'Torso' },
    { k: 'equipada', rot: 'Equipada', w: 'w3 dw3', t: 'bool', def: true },
    { k: 'obs', rot: 'Observações', w: 'w6', t: 'area', ph: 'Desvantagem em Furtividade...' } ] },
  magias: { add: 'magia', vazio: 'O grimório ainda está em branco.', acoes: 'magia', campos: [
    { k: 'nome', rot: 'Nome', w: 'w6 dw3', ph: 'Bola de Fogo' },
    { k: 'nivel', rot: 'Nível / Círculo', w: 'w3 dw1', ph: '3º' },
    { k: 'custo', rot: 'Custo', w: 'w3 dw2', ph: '5 PM' },
    { k: 'dano', rot: 'Dano / cura', w: 'w3 dw3', ph: '8d6' },
    { k: 'tipo', rot: 'Tipo de dano', w: 'w3 dw3', t: 'sel', opcoes: TIPOS_DANO },
    { k: 'desc', rot: 'Descrição', w: 'w6', t: 'area', ph: 'Alcance, área, efeito...' } ] },
  ataques: { add: 'ataque', vazio: 'Nenhum ataque cadastrado. Punhos também contam!', acoes: 'ataque', campos: [
    { k: 'img', rot: 'Imagem', w: 'w2 dw1', t: 'img' },
    { k: 'nome', rot: 'Nome', w: 'w4 dw3', ph: 'Espada longa' },
    { k: 'acerto', rot: 'Acerto', w: 'w2 dw1', t: 'mod', def: 0 },
    { k: 'dano', rot: 'Dano', w: 'w2 dw1', ph: '1d8+3' },
    { k: 'tipo', rot: 'Tipo de dano', w: 'w6 dw2', t: 'sel', opcoes: TIPOS_DANO },
    { k: 'desc', rot: 'Descrição', w: 'w6 dw3', t: 'area', ph: 'Alcance, propriedades, efeitos extras...' } ] }
};
// só aceita as miniaturas JPEG geradas por reduzirImagem()
const imgOk = v => (typeof v === 'string' && v.length < 600000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : '');
function valorCampo(c, v) { return c.t === 'img' ? imgOk(v) : ehNum(c) ? num(v, c.def ?? 0) : c.t === 'bool' ? (v === undefined ? (c.def ?? false) : !!v) : str(v); }
const modAtributo = (nome, f = ficha) => { const n = String(nome || '').trim().toLowerCase(); const a = f.atributos.find(x => x.nome.trim().toLowerCase() === n); return a ? a.mod : 0; };
const totalPericia = (p, f = ficha) => (p.atributo ? modAtributo(p.atributo, f) : 0) + p.bonus;
const bonusArmaduras = f => f.armaduras.filter(a => a.equipada).reduce((s, a) => s + a.ca, 0);
function normalizar(o) {
  const f = fichaVazia();
  if (!o || typeof o !== 'object') return f;
  for (const k of ['jogador', 'nome', 'classe', 'raca', 'deslocamento', 'lore', 'notas']) if (k in o) f[k] = str(o[k]);
  for (const k of ['nivel', 'pv', 'pvMax', 'mana', 'manaMax', 'san', 'sanMax', 'ca']) if (k in o) f[k] = num(o[k], f[k]);
  f.foto = imgOk(o.foto);
  if (Array.isArray(o.atributos)) f.atributos = o.atributos.filter(a => a && typeof a === 'object').map(a => {
    const valor = num(a.valor, 10), manual = !!a.modManual;
    return { nome: str(a.nome), valor, mod: manual ? num(a.mod, modDe(valor)) : modDe(valor), modManual: manual };
  });
  for (const [k, def] of Object.entries(LISTAS)) if (Array.isArray(o[k])) f[k] = o[k].filter(r => r && typeof r === 'object').map(r => {
    const x = {}; for (const c of def.campos) x[c.k] = valorCampo(c, r[c.k]); return x;
  });
  if (Array.isArray(o.condicoes)) f.condicoes = [...new Set(o.condicoes.map(str).map(s => s.trim()).filter(Boolean))];
  return f;
}
// nome de quem sentou no lugar; cai no nome fixo de JOGADORES enquanto ninguém se apresentou
const nomeJog = (i, f) => (f && str(f.jogador).trim()) || JOGADORES[i] || `Jogador ${i + 1}`;
function linhaVazia(lista) { const x = {}; for (const c of LISTAS[lista].campos) x[c.k] = valorCampo(c, undefined); return x; }

/* ============================ estado ============================ */
let slot = null, ficha = fichaVazia(), hist = [];
