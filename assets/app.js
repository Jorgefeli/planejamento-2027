import { cifrar, decifrar, normalizar } from './cofre.js';
import * as gh from './github.js';
import { CONFIG } from './config.js';
import { Equipe } from './equipe.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const curto = (i) => MESES[i].slice(0, 3).toLowerCase();
const reais = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
const mil = (v) => 'R$ ' + Math.round(v / 1000).toLocaleString('pt-BR') + ' mil';
const num = (v) => Number(v).toLocaleString('pt-BR');
const soma = (l, k) => l.reduce((t, x) => t + (Number(x[k]) || 0), 0);
const LINHAS = ['Devocional', 'Educação', 'Psicologia', 'Convite ou história'];
const DESLOC = { Devocional: 0, 'Educação': 1, Psicologia: 3, 'Convite ou história': 4 };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/* datas sempre como AAAA-MM-DD, sem fuso */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const maisDias = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const dm = (s) => (s ? `${s.slice(8)}/${s.slice(5, 7)}` : '');
const diaPost = (c) => maisDias(c.semana, DESLOC[c.linha] ?? 0);
const hoje = () => iso(new Date());

const SITUACOES = ['Não iniciado', 'Em desenvolvimento', 'Aprovado', 'Publicado'];
const TOM = { 'Não iniciado': '', 'Em desenvolvimento': 'and', Aprovado: 'apr', 'A planejar': '', 'A procurar': '', 'Em aberto': 'at', Encerrada: '', 'Em preparo': 'and', 'Em conversa': 'and', Confirmada: 'and', Publicado: 'ok', Realizada: 'ok', Ativa: 'ok', Respondida: 'ok' };
const tag = (s) => `<span class="tag ${TOM[s] ?? ''}">${esc(s)}</span>`;
const linkSeguro = (u) => (/^https:\/\//i.test(u || '') ? u : '');

const S = { equipe: null, nome: localStorage.getItem('painel27.nome') || '', dados: null, senha: '', admin: null, original: '', mes: 0, filtro: { linha: '', status: '' }, tGrupo: '', tStatus: '', aba: 'resultados', busca: '', salvando: false };
/* lista já com o que a equipe preencheu por cima do plano */
const lista = (col) => (S.equipe && (col === 'tarefas' || col === 'conteudos') ? S.dados[col].map((x) => S.equipe.de(x)) : S.dados[col]);
const podeLancar = () => Boolean(S.equipe || S.admin);
const sujo = () => Boolean(S.admin) && JSON.stringify(S.dados) !== S.original;

/* ---------- campos editáveis ---------- */
const sel = (...o) => ({ tipo: 'sel', op: o });
const ESQ = {
  conteudos: { nome: 'Conteúdo', um: 'post', titulo: (x) => x.tema, sub: (x) => `${dm(diaPost(x))} · ${x.linha}`, st: 'status', campos: [
    ['tema', 'Tema', { ch: 1, obr: 1 }], ['semana', 'Semana (segunda-feira)', { tipo: 'date', obr: 1 }], ['linha', 'Linha', sel(...LINHAS)],
    ['status', 'Situação', sel(...SITUACOES)], ['resp', 'Responsável'], ['link', 'Link do post ou da arte', { tipo: 'url', ch: 1 }], ['obs', 'Observações', { tipo: 'area', ch: 1 }]] },
  tarefas: { nome: 'Tarefas', um: 'tarefa', titulo: (x) => x.titulo, sub: (x) => `${x.prazo ? 'até ' + dm(x.prazo) : 'sem prazo'} · ${x.grupo}`, st: 'status', campos: [
    ['titulo', 'Tarefa', { ch: 1, obr: 1 }], ['prazo', 'Prazo', { tipo: 'date' }], ['status', 'Situação', sel(...SITUACOES)],
    ['resp', 'Responsável'], ['grupo', 'Grupo', { lista: 1, obr: 1 }], ['obs', 'Observações', { tipo: 'area', ch: 1 }]] },
  parcerias: { nome: 'Parcerias', um: 'parceria', titulo: (x) => x.nome, sub: (x) => x.tipo, st: 'etapa', campos: [
    ['nome', 'Parceiro', { ch: 1, obr: 1 }], ['tipo', 'Para', sel('Ações', 'Conteúdo')], ['etapa', 'Etapa', sel('A procurar', 'Em conversa', 'Ativa', 'Encerrada')],
    ['pedir', 'O que pedir', { tipo: 'area', ch: 1 }], ['oferece', 'O que o Centro oferece', { tipo: 'area', ch: 1 }], ['resp', 'Responsável no Centro'], ['contato', 'Contato no parceiro'], ['proximo', 'Próximo passo', { ch: 1 }]] },
  meses: { nome: 'Temas e ativações', um: 'mês', fixo: 1, titulo: (x) => x.campanha, sub: (x) => x.ativacao, st: 'status', campos: [
    ['campanha', 'Campanha', { obr: 1 }], ['cor', 'Cor', { tipo: 'color' }], ['causa', 'Causa', { ch: 1 }], ['ligacao', 'Ligação com o Centro', { ch: 1 }], ['tambem', 'Também cabe no mês', { ch: 1 }],
    ['ativacao', 'Ativação', { ch: 1, obr: 1 }], ['descricao', 'Como é a ativação', { tipo: 'area', ch: 1 }], ['onde', 'Onde'], ['parceiro', 'Parceiro a convidar'],
    ['data', 'Data da ativação', { tipo: 'date' }], ['status', 'Situação', sel('A planejar', 'Em preparo', 'Confirmada', 'Realizada')], ['resp', 'Responsável'], ['participantes', 'Participantes', { tipo: 'number' }]] },
  campanhas: { nome: 'Campanhas', um: 'campanha', titulo: (x) => x.nome, sub: (x) => `${dm(x.inicio)} a ${dm(x.fim)}`, campos: [
    ['nome', 'Campanha', { ch: 1, obr: 1 }], ['tipo', 'Tipo', sel('Principal', 'Apoio')], ['foco', 'Público'], ['inicio', 'Início', { tipo: 'date', obr: 1 }], ['fim', 'Fim', { tipo: 'date', obr: 1 }],
    ['acao', 'O que será feito', { tipo: 'area', ch: 1 }], ['meta', 'Meta', { ch: 1 }]] },
  redes: { nome: 'Redes sociais', um: 'perfil', titulo: (x) => x.rede, sub: (x) => x.perfil, campos: [
    ['rede', 'Rede', sel('Instagram', 'Facebook', 'YouTube', 'LinkedIn')], ['perfil', 'Nome do perfil', { obr: 1 }], ['url', 'Endereço', { tipo: 'url', ch: 1, obr: 1 }]] },
  decisoes: { nome: 'A confirmar', um: 'pergunta', titulo: (x) => x.pergunta, sub: (x) => x.resposta || 'Sem resposta', st: 'status', campos: [
    ['pergunta', 'Pergunta', { tipo: 'area', ch: 1, obr: 1 }], ['resposta', 'Resposta', { tipo: 'area', ch: 1 }], ['status', 'Situação', sel('Em aberto', 'Respondida')]] },
  guia: { nome: 'Guia', um: 'item', titulo: (x) => x.titulo, sub: (x) => x.secao, campos: [
    ['secao', 'Seção', { ch: 1, lista: 1, obr: 1 }], ['titulo', 'Título', { ch: 1, obr: 1 }], ['texto', 'Texto', { tipo: 'area', ch: 1 }]] },
};
/* dados gravados por versões anteriores do painel */
const ANTIGAS = { 'A fazer': 'Não iniciado', Fazendo: 'Em desenvolvimento', 'Em produção': 'Em desenvolvimento', Pronto: 'Aprovado', Feito: 'Publicado' };
function atualizar(d) {
  for (const x of [...d.tarefas, ...d.conteudos]) x.status = ANTIGAS[x.status] || x.status;
  d.redes ??= [
    { id: 's1', rede: 'Instagram', perfil: '@centrointegrado_jp', url: 'https://www.instagram.com/centrointegrado_jp/' },
    { id: 's2', rede: 'Facebook', perfil: 'CIJP.joaodepaula', url: 'https://www.facebook.com/CIJP.joaodepaula/' },
    { id: 's3', rede: 'YouTube', perfil: '@centrointegrado-joaodepaula', url: 'https://www.youtube.com/@centrointegrado-joaodepaula' },
    { id: 's4', rede: 'LinkedIn', perfil: 'centrointegrado-jp', url: 'https://www.linkedin.com/company/centrointegrado-jp' }];
  return d;
}
/* no modo administrador, os títulos viram botões de edição em qualquer tela */
const edita = (col, x, t) => (S.admin ? `<button class="ed" data-ed="${col}:${esc(x.id)}" title="Editar">${esc(t)}</button>` : esc(t));

/* ---------- contas ---------- */
function metaMes(i) {
  const r = S.dados.resultados;
  if (r[i].metaBazar != null) return r[i].metaBazar;
  const livres = r.filter((x) => x.metaBazar == null).length;
  return Math.max(0, (S.dados.metas.bazar - soma(r, 'metaBazar')) / livres);
}
function placar() {
  const d = S.dados;
  return { usuarios: soma(d.resultados, 'usuarios'), visitantes: soma(d.resultados, 'visitantes'), bazar: soma(d.resultados, 'bazar'),
    posts: lista('conteudos').filter((c) => c.status === 'Publicado').length, parcerias: d.parcerias.filter((p) => p.etapa === 'Ativa').length,
    ativacoes: d.meses.filter((m) => m.status === 'Realizada').length };
}
function tinta(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0675 ? '#ffffff' : '#1a2433';
}
const corOk = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#ffffff');
const corMes = (m) => { const c = corOk(m.cor); return `--c:${c};--ci:${tinta(c)}`; };
const mesAtual = () => { const h = hoje(), a = String(S.dados.ano); return h.slice(0, 4) < a ? 0 : h.slice(0, 4) > a ? 11 : Number(h.slice(5, 7)) - 1; };
function semanaAtual() {
  const ss = [...new Set(S.dados.conteudos.map((c) => c.semana))].sort();
  const h = hoje();
  return ss.find((s) => maisDias(s, 6) >= h) || ss[ss.length - 1];
}

/* ---------- telas ---------- */
const TELAS = { inicio: ['Visão geral', telaInicio], conteudo: ['Conteúdo', telaConteudo], meses: ['Temas e campanhas', telaMeses], tarefas: ['Tarefas', telaTarefas], parcerias: ['Parcerias', telaParcerias], bazar: ['Bazar', telaBazar], guia: ['Guia', telaGuia], admin: ['Administração', telaAdmin] };
const rota = () => { const r = location.hash.slice(1); return TELAS[r] ? r : 'inicio'; };
const cab = (t, s = '', dir = '') => `<div class="cab"><div><h1>${t}</h1>${s ? `<p class="sub">${s}</p>` : ''}</div>${dir}</div>`;

function faixa(ativa) {
  return `<div class="faixa" role="group" aria-label="Meses do ano">${S.dados.meses.map((m, i) => `<button data-mes="${i}" aria-pressed="${ativa === i}" aria-label="${esc(m.campanha)}" title="${esc(m.campanha)}" style="${corMes(m)}"><span class="cor"></span><span class="n">${curto(i)}</span></button>`).join('')}</div>`;
}
function desenhar() {
  if (!S.dados) return;
  const r = rota();
  const porMes = r === 'inicio' || r === 'conteudo';
  document.title = `${TELAS[r][0]} · Painel 2027`;
  $('#app').innerHTML = `<div class="topo"><p class="marca">Centro Integrado João de Paula<span>Painel do planejamento ${S.dados.ano}</span></p><button class="btn" data-sair>${S.admin ? 'Sair da administração' : 'Sair'}</button></div>
  ${faixa(porMes ? S.mes : -1)}
  <div class="corpo"><nav aria-label="Seções">${Object.entries(TELAS).map(([k, [n]]) => `${k === 'admin' ? '<hr>' : ''}<a href="#${k}" ${k === r ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
  <main tabindex="-1">${TELAS[r][1]()}</main>${redes()}</div>${barraSalvar()}`;
  const at = $('nav a[aria-current]'), nv = $('nav');
  if (nv.scrollWidth > nv.clientWidth) nv.scrollLeft = at.offsetLeft - 16;
}
const ICONES = {
  Instagram: ['#c13584', 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077'],
  Facebook: ['#1664d9', 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z'],
  YouTube: ['#e00000', 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z'],
  LinkedIn: ['#0a66c2', 'M2 8.5h4.4V22H2zM4.2 2a2.55 2.55 0 1 1 0 5.1 2.55 2.55 0 0 1 0-5.1zM9.2 8.5h4.2v1.85c.6-1.1 2-2.2 4.15-2.2 4.4 0 5.2 2.8 5.2 6.5V22h-4.4v-6.5c0-1.6 0-3.6-2.2-3.6s-2.55 1.7-2.55 3.5V22H9.2z'],
};
function redes() {
  const l = S.dados.redes.filter((x) => ICONES[x.rede] && linkSeguro(x.url));
  if (!l.length) return '';
  return `<aside class="redes" aria-label="Redes sociais"><h2>Nossas redes</h2><ul>${l.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><svg viewBox="-10 -10 44 44" aria-hidden="true"><rect x="-10" y="-10" width="44" height="44" fill="${ICONES[x.rede][0]}"/><path fill="#fff" d="${ICONES[x.rede][1]}"/></svg><span><b>${esc(x.rede)}</b><span>${esc(x.perfil)}</span></span></a></li>`).join('')}</ul></aside>`;
}
function barraSalvar() {
  return sujo() ? `<div class="salvar"><p>Há alterações que a equipe ainda não vê.</p><button class="btn" data-descartar>Descartar</button><button class="btn p" data-publicar ${S.salvando ? 'disabled' : ''}>${S.salvando ? 'Publicando…' : 'Publicar para a equipe'}</button></div>` : '';
}

function meta(rot, v, alvo, fmt = num, extra = '') {
  const p = alvo ? Math.min(100, (v / alvo) * 100) : 0;
  return `<div class="meta"><span>${rot}</span><b>${fmt(v)}</b><div class="barra" role="img" aria-label="${Math.round(p)}% da meta"><i style="width:${p}%"></i></div><span class="de">meta: ${fmt(alvo)}${extra}</span></div>`;
}
function telaInicio() {
  const d = S.dados, p = placar(), m = d.meses[S.mes], sem = semanaAtual(), h = hoje();
  const ini = `${d.ano}-01-01`;
  const faltam = Math.round((deIso(ini) - deIso(h)) / 864e5);
  const posts = lista('conteudos').filter((c) => c.semana === sem).sort((a, b) => diaPost(a).localeCompare(diaPost(b)));
  const abertas = lista('tarefas').filter((t) => t.status !== 'Publicado').sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9')).slice(0, 6);
  const dec = d.decisoes.filter((x) => x.status === 'Em aberto');
  const marco = d.marcos.find((x) => x.mes >= mesAtual() + 1);
  const claro = tinta(corOk(m.cor)) !== '#ffffff';
  return `${cab('Visão geral', faltam > 0 ? `O plano começa em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}. Próximo marco: ${MESES[marco.mes - 1].toLowerCase()}, com ${marco.usuarios} novos usuários e ${marco.parcerias} parcerias.` : `Próximo marco: fim de ${MESES[marco.mes - 1].toLowerCase()}, com ${marco.usuarios} novos usuários e ${marco.parcerias} parcerias ativas.`)}
  <section class="mes" style="${corMes(m)}" aria-label="Tema do mês"><div class="lado ${claro ? 'claro' : ''}"><p>Tema de ${MESES[S.mes].toLowerCase()}</p><h2>${edita('meses', m, m.campanha)}</h2><p>${esc(m.causa)}</p></div>
  <div class="det"><h3>Ativação: ${esc(m.ativacao)}</h3><p>${esc(m.descricao)}</p><dl class="def"><dt>Onde</dt><dd>${esc(m.onde)}</dd><dt>Parceiro</dt><dd>${esc(m.parceiro)}</dd><dt>Data</dt><dd>${m.data ? dm(m.data) : 'a definir'}</dd></dl>${tag(m.status)}</div></section>
  <section class="metas" aria-label="Metas do ano">${meta('Novos usuários', p.usuarios, d.metas.usuarios)}${meta('Visitantes', p.visitantes, d.metas.visitantes)}${meta('Posts publicados', p.posts, d.metas.posts)}${meta('Parcerias ativas', p.parcerias, d.metas.parcerias)}${meta('Bazar no ano', p.bazar, d.metas.bazar, (v) => (v ? mil(v) : 'R$ 0'))}</section>
  <div class="duas"><section class="bloco"><header><h2>Posts da semana de ${dm(sem)}</h2><a href="#conteudo" data-vaimes="${Number(sem.slice(5, 7)) - 1}">Ver o mês</a></header><ul class="lista">${posts.map((c) => `<li><span>${edita('conteudos', c, c.tema)}</span><span class="sub">${DIAS[deIso(diaPost(c)).getDay()]}, ${dm(diaPost(c))} · ${esc(c.linha)}${c.resp ? ' · ' + esc(c.resp) : ''}</span>${tag(c.status)}</li>`).join('')}</ul></section>
  <section class="bloco"><header><h2>A confirmar com a equipe</h2></header>${dec.length ? `<ul class="lista">${dec.map((x) => `<li style="grid-template-columns:1fr"><span>${edita('decisoes', x, x.pergunta)}</span></li>`).join('')}</ul>` : '<p class="vazio">Tudo respondido.</p>'}</section></div>
  <section class="bloco"><header><h2>Próximas tarefas</h2><a href="#tarefas">Ver todas</a></header>${listaTarefas(abertas)}</section>${acompanhamento()}`;
}
function acompanhamento() {
  const cs = [['usuarios', 'Novos usuários'], ['visitantes', 'Visitantes'], ['presenca', 'Presença média'], ['mensagens', 'Mensagens no Instagram']];
  const l = S.dados.resultados.filter((r) => cs.some(([k]) => r[k] != null));
  return `<section class="bloco"><header><h2>Resultados mês a mês</h2><a href="#bazar">Ver o bazar</a></header>${l.length ? `<div class="rolar"><table class="num"><thead><tr><th>Mês</th>${cs.map(([, n]) => `<th class="r">${n}</th>`).join('')}</tr></thead><tbody>${l.map((r) => `<tr><td>${MESES[r.mes - 1]}</td>${cs.map(([k]) => `<td class="r">${r[k] == null ? '–' : num(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Os números aparecem aqui quando o primeiro mês for lançado na administração.</p>'}</section>`;
}
function lancamento(col, x, nome) {
  return `<div class="lanca"><select data-lanca="${col}:${esc(x.id)}:status" aria-label="Situação de ${esc(nome)}">${SITUACOES.map((o) => `<option ${o === x.status ? 'selected' : ''}>${o}</option>`).join('')}</select><textarea data-lanca="${col}:${esc(x.id)}:obs" rows="1" aria-label="Observações de ${esc(nome)}" placeholder="Observações">${esc(x.obs)}</textarea></div>`;
}
const quem = (x) => (x.em ? `<span class="quem">${x.por ? esc(x.por) + ', ' : 'Atualizado em '}${new Date(x.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>` : '');
const seuNome = () => (S.equipe ? `<label class="campo"><span>Seu nome</span><input data-nome maxlength="40" autocomplete="name" value="${esc(S.nome)}" placeholder="Para a equipe saber quem atualizou"></label><p id="estado" role="status">${esc(S.equipe.estado)}</p>` : '');
function lancar(chave, v) {
  const [col, id, campo] = chave.split(':');
  if (S.equipe) S.equipe.anotar(id, { [campo]: v }, S.nome);
  else { S.dados[col].find((t) => t.id === id)[campo] = v; atualizaBarra(); }
}
function listaTarefas(l, lancar) {
  if (!l.length) return '<p class="vazio">Nenhuma tarefa aqui.</p>';
  const h = hoje();
  return `<ul class="lista">${l.map((t) => { const at = t.prazo && t.prazo < h && t.status !== 'Publicado'; return `<li><span>${edita('tarefas', t, t.titulo)}</span><span class="sub">${t.prazo ? 'até ' + dm(t.prazo) : 'sem prazo'} · ${esc(t.grupo)} · ${t.resp ? esc(t.resp) : 'sem responsável'}${at ? ' · <strong>atrasada</strong>' : ''}</span>${lancar ? '' : tag(t.status)}${lancar ? lancamento('tarefas', t, t.titulo) : t.obs ? `<p class="obs">${esc(t.obs)}</p>` : ''}${quem(t)}</li>`; }).join('')}</ul>`;
}
const opcoes = (l, v, todos) => `<option value="">${todos}</option>${l.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}`;

function telaConteudo() {
  const d = S.dados, m = d.meses[S.mes], f = S.filtro, sa = semanaAtual();
  const doMes = lista('conteudos').filter((c) => Number(c.semana.slice(5, 7)) - 1 === S.mes);
  const pub = doMes.filter((c) => c.status === 'Publicado').length;
  const vis = doMes.filter((c) => (!f.linha || c.linha === f.linha) && (!f.status || c.status === f.status));
  const semanas = [...new Set(vis.map((c) => c.semana))].sort();
  return `${cab(`Conteúdo de ${MESES[S.mes].toLowerCase()}`, `${esc(m.campanha)}: ${esc(m.causa.toLowerCase())}. ${pub} de ${doMes.length} posts publicados. Escolha outro mês na faixa de cores.`, S.admin ? '<button class="btn" data-novo="conteudos">Novo post</button>' : '')}
  <div class="filtros"><label class="campo"><span>Linha</span><select data-f="linha">${opcoes(LINHAS, f.linha, 'Todas')}</select></label><label class="campo"><span>Situação</span><select data-f="status">${opcoes(SITUACOES, f.status, 'Todas')}</select></label>${seuNome()}</div>
  <section class="bloco">${semanas.length ? semanas.map((s) => `<div class="semana ${s === sa ? 'agora' : ''}"><div class="dia">${dm(s)}<span>${s === sa ? (hoje() < s ? 'próxima' : 'esta semana') : 'semana'}</span></div>${LINHAS.filter((l) => !f.linha || l === f.linha).map((l) => vis.filter((c) => c.semana === s && c.linha === l).map((c) => `<article class="post"><span class="l">${esc(c.linha)}, ${DIAS[deIso(diaPost(c)).getDay()]} ${dm(diaPost(c))}</span><h3>${edita('conteudos', c, c.tema)}</h3>${podeLancar() ? '' : tag(c.status)}${c.resp ? `<span class="l">${esc(c.resp)}</span>` : ''}${linkSeguro(c.link) ? `<a href="${esc(c.link)}" target="_blank" rel="noopener noreferrer">Abrir link</a>` : ''}${podeLancar() ? lancamento('conteudos', c, c.tema) : c.obs ? `<span class="l">${esc(c.obs)}</span>` : ''}${quem(c)}</article>`).join('')).join('')}</div>`).join('') : '<p class="vazio">Nenhum post com esses filtros neste mês.</p>'}</section>
  <p class="sub">Orientações de saúde, direitos e documentos precisam de revisão de um profissional antes de publicar.</p>`;
}
function telaMeses() {
  const d = S.dados, ano = d.ano, t0 = deIso(`${ano}-01-01`), tot = deIso(`${ano + 1}-01-01`) - t0;
  const pos = (s) => Math.min(100, Math.max(0, ((deIso(s) - t0) / tot) * 100));
  const cs = [...d.campanhas].sort((a, b) => a.inicio.localeCompare(b.inicio));
  return `${cab('Temas e campanhas', `Cada mês segue uma campanha de conscientização por cor e tem uma ativação presencial. ${placar().ativacoes} de ${d.metas.ativacoes} ativações realizadas.`)}
  <section class="bloco"><header><h2>Campanhas do ano</h2><p class="legenda">Escuro: principais. Claro: de apoio.</p></header><div class="gantt"><div class="li so"><span></span><div class="esc" aria-hidden="true">${MESES.map((_, i) => `<span>${curto(i)}</span>`).join('')}</div></div>
  ${cs.map((c) => { const a = pos(c.inicio), b = pos(maisDias(c.fim, 1)); return `<div class="li"><div><h3>${edita('campanhas', c, c.nome)}</h3><span class="sub">${dm(c.inicio)} a ${dm(c.fim)}</span></div><div class="trilho" tabindex="0" role="img" aria-label="${esc(c.nome)}, de ${dm(c.inicio)} a ${dm(c.fim)}" data-tip="${esc(`${c.acao}${c.meta ? '\nMeta: ' + c.meta : ''}`)}"><i class="${c.tipo === 'Principal' ? '' : 'ap'}" style="left:${a}%;width:${Math.max(1, b - a)}%"></i></div></div>`; }).join('')}</div></section>
  <section class="bloco"><header><h2>Metas das campanhas principais</h2></header><ul class="lista">${cs.filter((c) => c.tipo === 'Principal').map((c) => `<li style="grid-template-columns:1fr"><h3>${esc(c.nome)}</h3><span>${esc(c.acao)}.</span><span class="sub">Meta: ${esc(c.meta || 'a definir')}</span></li>`).join('')}</ul></section>
  <div class="grade">${d.meses.map((m) => `<article class="ficha" style="${corMes(m)}"><div class="c">${edita('meses', m, m.campanha)}</div><div class="t"><p class="sub">${esc(m.causa)}</p><h3>${esc(m.ativacao)}</h3><p>${esc(m.descricao)}</p><dl class="def"><dt>Onde</dt><dd>${esc(m.onde)}</dd><dt>Parceiro</dt><dd>${esc(m.parceiro)}</dd><dt>Data</dt><dd>${m.data ? dm(m.data) : 'a definir'}</dd>${m.resp ? `<dt>Responsável</dt><dd>${esc(m.resp)}</dd>` : ''}${m.participantes != null ? `<dt>Participantes</dt><dd>${num(m.participantes)}</dd>` : ''}<dt>No mês</dt><dd>${esc(m.tambem)}</dd></dl>${tag(m.status)}</div></article>`).join('')}</div>`;
}
function telaTarefas() {
  const d = S.dados, gs = [...new Set(lista('tarefas').map((t) => t.grupo))];
  const l = lista('tarefas').filter((t) => (!S.tGrupo || t.grupo === S.tGrupo) && (!S.tStatus || t.status === S.tStatus)).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9'));
  const feitas = lista('tarefas').filter((t) => t.status === 'Publicado').length;
  const chaves = [...new Set(l.map((t) => (t.prazo || '').slice(0, 7)))];
  return `${cab('Tarefas', `${feitas} de ${d.tarefas.length} publicadas.${S.equipe ? ' Mude a situação e escreva observações na lista. Tudo é salvo sozinho.' : S.admin ? ' Mude a situação e escreva observações direto na lista.' : ''}`, S.admin ? '<button class="btn" data-novo="tarefas">Nova tarefa</button>' : '')}
  <div class="filtros"><label class="campo"><span>Grupo</span><select data-t="tGrupo">${opcoes(gs, S.tGrupo, 'Todos')}</select></label><label class="campo"><span>Situação</span><select data-t="tStatus">${opcoes(SITUACOES, S.tStatus, 'Todas')}</select></label>${seuNome()}</div>
  ${chaves.map((k) => `<section class="bloco"><header><h2>${k ? MESES[Number(k.slice(5)) - 1] + (k.slice(0, 4) !== String(d.ano) ? ' de ' + k.slice(0, 4) : '') : 'Sem prazo'}</h2></header>${listaTarefas(l.filter((t) => (t.prazo || '').slice(0, 7) === k), podeLancar())}</section>`).join('') || '<p class="vazio">Nenhuma tarefa com esses filtros.</p>'}`;
}
function telaParcerias() {
  const d = S.dados, a = d.parcerias.filter((p) => p.etapa === 'Ativa');
  const bl = (tipo, alvo) => { const l = d.parcerias.filter((p) => p.tipo === tipo); return `<section class="bloco"><header><h2>Para ${tipo === 'Ações' ? 'as ações' : 'o conteúdo'}</h2></header><div class="rolar"><table class="larg"><thead><tr><th style="width:24%">Parceiro</th><th style="width:28%">O que pedir</th><th style="width:22%">O que o Centro oferece</th><th>Próximo passo</th><th>Etapa</th></tr></thead><tbody>${l.map((p) => `<tr><td><strong>${edita('parcerias', p, p.nome)}</strong>${p.resp ? `<br><span class="sub">${esc(p.resp)}</span>` : ''}</td><td>${esc(p.pedir)}</td><td>${esc(p.oferece) || '<span class="sub">a definir</span>'}</td><td>${esc(p.proximo) || '<span class="sub">a definir</span>'}</td><td>${tag(p.etapa)}</td></tr>`).join('')}</tbody></table></div></section>`; };
  return `${cab('Parcerias', `${a.length} de ${d.metas.parcerias} ativas. Uma parceria conta como ativa com acordo escrito e pelo menos uma entrega feita.`, S.admin ? '<button class="btn" data-novo="parcerias">Nova parceria</button>' : '')}${bl('Ações')}${bl('Conteúdo')}`;
}
function grafico(itens, { alt, rotulo, max, w = 760, h = 250 }) {
  const e = 24, base = h - 28, alt0 = base - e, passo = w / itens.length, lb = Math.min(44, passo * 0.56);
  const y = (v) => base - (v / max) * alt0;
  return `<svg class="graf" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt)}"><line x1="0" x2="${w}" y1="${base}" y2="${base}" stroke="#b5c0d0"/>${itens.map((d, i) => { const cx = passo * i + passo / 2, x = cx - lb / 2, top = y(d.v || 0), r = Math.min(4, base - top);
    return `<g data-tip="${esc(d.tip)}"><rect x="${passo * i}" y="0" width="${passo}" height="${h}" fill="transparent"/>${d.v ? `<path class="b" d="M${x} ${base}V${top + r}q0 ${-r} ${r} ${-r}h${lb - 2 * r}q${r} 0 ${r} ${r}V${base}z" fill="${d.vazada ? '#fff' : 'var(--dado)'}" ${d.vazada ? 'stroke="var(--dado)" stroke-width="2" stroke-dasharray="5 3"' : ''}/>` : ''}${d.meta ? `<line x1="${cx - lb / 2 - 5}" x2="${cx + lb / 2 + 5}" y1="${y(d.meta)}" y2="${y(d.meta)}" stroke="var(--tinta)" stroke-width="2"/>` : ''}${rotulo && d.v ? `<text class="v" x="${cx}" y="${top - 8}" text-anchor="middle">${rotulo(d.v)}</text>` : ''}<text x="${cx}" y="${h - 8}" text-anchor="middle">${d.n}</text></g>`; }).join('')}</svg>`;
}
function telaBazar() {
  const d = S.dados, r = d.resultados, p = placar(), com = r.filter((x) => x.bazar != null), n = com.length;
  const esperado = com.reduce((t, x) => t + metaMes(x.mes - 1), 0), dif = p.bazar - esperado;
  const hist = [...d.historico.map((x, i, a) => ({ n: x.ano, v: x.valor, vazada: x.estimativa, tip: `${x.ano}: ${reais(x.valor)}${x.estimativa ? ' (estimativa)' : ''}${i ? `\n${((x.valor / a[i - 1].valor - 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% sobre ${a[i - 1].ano}` : ''}` })), { n: `meta ${d.ano}`, v: d.metas.bazar, vazada: true, tip: `Meta de ${d.ano}: ${reais(d.metas.bazar)}` }];
  const mx = Math.max(...r.map((x) => Math.max(x.bazar || 0, metaMes(x.mes - 1)))) * 1.1 || 1;
  return `${cab('Bazar', n ? `${reais(p.bazar)} em ${n} ${n === 1 ? 'mês lançado' : 'meses lançados'}, ${reais(Math.abs(dif))} ${dif >= 0 ? 'acima' : 'abaixo'} da meta do período.` : `Meta de ${reais(d.metas.bazar)} no ano. O faturamento aparece aqui quando o primeiro mês for lançado na administração.`)}
  <section class="bloco"><header><h2>Faturamento por mês</h2><p class="legenda">Barra: realizado. Traço: meta do mês.</p></header>${grafico(r.map((x, i) => ({ n: curto(i), v: x.bazar, meta: metaMes(i), tip: `${MESES[i]}\nRealizado: ${x.bazar == null ? 'sem lançamento' : reais(x.bazar)}\nMeta: ${reais(metaMes(i))}` })), { alt: 'Faturamento mensal do bazar comparado com a meta de cada mês. Os valores estão na tabela abaixo.', max: mx })}
  <div class="rolar" style="margin-top:1rem"><table class="num"><thead><tr><th>Mês</th><th class="r">Realizado</th><th class="r">Meta</th><th class="r">Diferença</th></tr></thead><tbody>${r.map((x, i) => `<tr><td>${MESES[i]}</td><td class="r">${x.bazar == null ? '–' : reais(x.bazar)}</td><td class="r">${reais(metaMes(i))}</td><td class="r">${x.bazar == null ? '–' : (x.bazar - metaMes(i) >= 0 ? '+ ' : '− ') + reais(Math.abs(x.bazar - metaMes(i)))}</td></tr>`).join('')}</tbody></table></div></section>
  <section class="bloco"><header><h2>Histórico e meta</h2><p class="legenda">Tracejado: estimativa ou meta.</p></header>${grafico(hist, { alt: 'Faturamento anual: ' + hist.map((x) => `${x.n}, ${reais(x.v)}`).join('; '), rotulo: mil, max: Math.max(...hist.map((x) => x.v)) })}</section>
  <section class="bloco"><header><h2>Cenários para ${d.ano}</h2></header><div class="rolar"><table><thead><tr><th>Cenário</th><th class="r">Crescimento</th><th class="r">No ano</th><th class="r">Por mês</th><th>Quando acontece</th></tr></thead><tbody>${d.cenarios.map((c) => `<tr class="num"><td><strong>${esc(c.nome)}</strong></td><td class="r">${esc(c.crescimento)}</td><td class="r">${reais(c.valor)}</td><td class="r">${reais(c.valor / 12)}</td><td style="min-width:220px;padding-left:1rem">${esc(c.quando)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function telaGuia() {
  const d = S.dados, ss = [...new Set(d.guia.map((g) => g.secao))];
  return `${cab('Guia', 'O combinado do plano para consultar no dia a dia.')}${ss.map((s) => `<section class="bloco"><header><h2>${esc(s)}</h2></header><ul class="lista">${d.guia.filter((g) => g.secao === s).map((g) => `<li style="grid-template-columns:1fr"><h3>${edita('guia', g, g.titulo)}</h3><p style="white-space:pre-line">${esc(g.texto)}</p></li>`).join('')}</ul></section>`).join('')}`;
}

/* ---------- administração ---------- */
function telaAdmin() {
  if (!S.admin) {
    const novo = `https://github.com/settings/personal-access-tokens/new`;
    return `${cab('Administração', 'Para alterar o plano, entre com um token do GitHub. Quem só tem a senha da equipe consegue ver, mas não alterar.')}
    <section class="bloco"><form id="f-token" class="campo" style="gap:1rem;max-width:520px"><label class="campo"><span>Token do GitHub</span><input type="password" name="token" autocomplete="off" required placeholder="github_pat_…"></label><label class="marcar"><input type="checkbox" name="lembrar"> Lembrar neste computador (só em computador de uso pessoal)</label><p class="erro" role="alert"></p><div><button class="btn p">Entrar na administração</button></div></form></section>
    <section class="bloco"><header><h2>Como criar o token</h2></header><ol class="passos"><li>Abra a <a href="${novo}" target="_blank" rel="noopener noreferrer">página de novo token do GitHub</a> com a conta ${esc(CONFIG.dono)}.</li><li>Dê um nome, como “Painel 2027”, e escolha a validade.</li><li>Em “Repository access”, marque “Only select repositories” e escolha <strong>${esc(CONFIG.repositorio)}</strong>.</li><li>Em “Permissions”, adicione “Contents” com acesso “Read and write”.</li><li>Gere o token, copie e cole aqui.</li></ol></section>`;
  }
  const abas = { resultados: 'Resultados do mês', metas: 'Metas', ...Object.fromEntries(Object.entries(ESQ).map(([k, e]) => [k, e.nome])), equipe: 'Acesso da equipe', ajustes: 'Senha e cópia' };
  const u = S.dados.atualizadoEm ? new Date(S.dados.atualizadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  return `${cab('Administração', `Última publicação: ${esc(u)}. As mudanças só chegam à equipe depois de publicar.`)}<div class="abas" role="group" aria-label="O que editar">${Object.entries(abas).map(([k, n]) => `<button data-aba="${k}" aria-pressed="${S.aba === k}">${n}</button>`).join('')}</div>${S.aba === 'resultados' ? admResultados() : S.aba === 'metas' ? admMetas() : S.aba === 'equipe' ? admEquipe() : S.aba === 'ajustes' ? admAjustes() : admLista(S.aba)}`;
}
const COLS = [['bazar', 'Bazar (R$)'], ['metaBazar', 'Meta do bazar (R$)'], ['usuarios', 'Novos usuários'], ['visitantes', 'Visitantes'], ['presenca', 'Presença média'], ['mensagens', 'Mensagens no Instagram']];
function admResultados() {
  return `<section class="bloco"><header><h2>Números de cada mês</h2></header><p class="sub" style="margin-bottom:1rem">Lance só o que aconteceu no mês, sem somar os anteriores. Meta do bazar em branco divide por igual o que falta da meta do ano.</p><div class="rolar"><table class="entrada larg"><thead><tr><th>Mês</th>${COLS.map(([, n]) => `<th class="r">${n}</th>`).join('')}</tr></thead><tbody>${S.dados.resultados.map((r, i) => `<tr><td>${MESES[i]}</td>${COLS.map(([k, n]) => `<td><input inputmode="decimal" data-res="${i}:${k}" aria-label="${n}, ${MESES[i]}" value="${r[k] ?? ''}" ${k === 'metaBazar' ? `placeholder="${Math.round(metaMes(i))}"` : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
function admMetas() {
  const m = S.dados.metas, r = [['usuarios', 'Novos usuários'], ['visitantes', 'Visitantes nas atividades abertas'], ['posts', 'Posts publicados'], ['parcerias', 'Parcerias ativas'], ['ativacoes', 'Ativações presenciais'], ['bazar', 'Faturamento do bazar (R$)']];
  return `<section class="bloco"><header><h2>Metas do ano</h2></header><div class="cmp">${r.map(([k, n]) => `<label class="campo"><span>${n}</span><input inputmode="decimal" data-meta="${k}" value="${m[k]}"></label>`).join('')}</div></section>
  <section class="bloco"><header><h2>Marcos do trimestre (acumulado)</h2></header><div class="rolar"><table class="entrada"><thead><tr><th>Até o fim de</th><th class="r">Novos usuários</th><th class="r">Parcerias ativas</th></tr></thead><tbody>${S.dados.marcos.map((x, i) => `<tr><td>${MESES[x.mes - 1]}</td>${['usuarios', 'parcerias'].map((k) => `<td><input inputmode="decimal" data-marco="${i}:${k}" aria-label="${k}, ${MESES[x.mes - 1]}" value="${x[k]}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
  <section class="bloco"><header><h2>Bazar em anos anteriores (R$)</h2></header><div class="cmp">${S.dados.historico.map((x, i) => `<label class="campo"><span>${x.ano}${x.estimativa ? ' (estimativa)' : ''}</span><input inputmode="decimal" data-hist="${i}" value="${x.valor}"></label>${x.estimativa || x.ano === S.dados.ano - 1 ? `<label class="marcar"><input type="checkbox" data-fechado="${i}" ${x.estimativa ? '' : 'checked'}> ${x.ano} já fechou, não é mais estimativa</label>` : ''}`).join('')}</div></section>`;
}
function admLista(col) {
  const e = ESQ[col], q = S.busca.toLowerCase();
  const l = lista(col).filter((x) => !q || JSON.stringify(Object.values(x)).toLowerCase().includes(q));
  return `<div class="filtros"><label class="campo" style="flex:1 1 240px"><span>Buscar</span><input type="search" data-busca value="${esc(S.busca)}"></label>${e.fixo ? '' : `<button class="btn" data-novo="${col}">Adicionar ${e.um}</button>`}</div><section class="bloco" id="res-lista">${itensLista(col, l)}</section>`;
}
const itensLista = (col, l) => (l.length ? `<ul class="lista">${l.map((x) => `<li><span>${edita(col, x, ESQ[col].titulo(x))}</span><span class="sub">${esc(ESQ[col].sub(x))}</span>${ESQ[col].st ? tag(x[ESQ[col].st]) : ''}</li>`).join('')}</ul>` : '<p class="vazio">Nada encontrado.</p>');
function admEquipe() {
  const r = CONFIG.equipe.repositorio;
  const repo = `https://github.com/new?name=${r}&visibility=private&description=${encodeURIComponent('Preenchimento da equipe no Painel 2027')}`;
  const tok = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Painel 2027 equipe')}&target_name=${CONFIG.dono}&expires_in=366&contents=write`;
  const ligado = Boolean(S.dados.equipe);
  return `<section class="bloco"><header><h2>${ligado ? 'A equipe já pode preencher' : 'Deixar a equipe preencher'}</h2></header><p style="margin-bottom:1rem">Quem abre o painel com a senha ${ligado ? 'muda' : 'passa a mudar'} a situação e as observações das tarefas e dos posts, sem token. Metas, bazar e o resto do plano continuam só com você.</p>
  ${ligado ? '<button class="btn perigo" data-desligar>Desligar o preenchimento da equipe</button>' : ''}</section>
  <section class="bloco"><header><h2>${ligado ? 'Trocar o token da equipe' : 'Como liberar'}</h2></header><ol class="passos">${ligado ? '' : `<li><a href="${repo}" target="_blank" rel="noopener noreferrer">Crie o repositório ${r}</a>. A página já abre preenchida: confira se está “Private” e confirme.</li>`}<li><a href="${tok}" target="_blank" rel="noopener noreferrer">Crie o token da equipe</a>. Em “Repository access”, marque “Only select repositories” e escolha só <strong>${r}</strong>. O resto já vem preenchido.</li><li>Copie o token, cole aqui e clique em Liberar.</li></ol>
  <form id="f-equipe" class="campo" style="gap:1rem;max-width:520px;margin-top:1.25rem"><label class="campo"><span>Token da equipe</span><input type="password" name="token" autocomplete="off" required placeholder="github_pat_…"></label><p class="erro" role="alert"></p><div><button class="btn p">${ligado ? 'Trocar o token' : 'Liberar para a equipe'}</button></div></form>
  <p class="sub" style="margin-top:1rem">O token fica guardado junto do plano, criptografado com a senha. Por isso, não use aqui o seu token de administrador. Se alguém sair da equipe, troque a senha, apague este token no GitHub e crie outro. O token vence em um ano.</p></section>`;
}
function admAjustes() {
  return `<section class="bloco"><header><h2>Trocar a senha da equipe</h2></header><form id="f-senha" class="campo" style="gap:1rem;max-width:520px"><label class="campo"><span>Nova senha</span><input name="s" minlength="16" required autocomplete="off"><small>Use pelo menos 16 letras. Cinco ou seis palavras soltas funcionam bem.</small></label><p class="erro" role="alert"></p><div><button class="btn">Trocar e publicar</button></div><p class="sub">A senha nova vale daqui para a frente. As versões antigas continuam no histórico do GitHub e abrem com a senha antiga.</p></form></section>
  <section class="bloco"><header><h2>Cópia de segurança</h2></header><p style="margin-bottom:1rem">O arquivo sai sem senha, com o faturamento. Guarde em lugar reservado.</p><button class="btn" data-baixar>Baixar cópia dos dados</button></section>`;
}

const dlg = $('#dlg');
let editando = null;
function abrir(col, id) {
  const e = ESQ[col], novo = !id;
  const x = novo ? Object.fromEntries(e.campos.map(([k, , o = {}]) => [k, o.tipo === 'sel' ? o.op[0] : o.tipo === 'number' ? null : ''])) : lista(col).find((i) => i.id === id);
  if (!x) return;
  if (novo && col === 'conteudos') { x.semana = S.dados.conteudos.map((c) => c.semana).sort().find((s) => Number(s.slice(5, 7)) - 1 === S.mes) || semanaAtual(); }
  editando = { col, id };
  dlg.innerHTML = `<form method="dialog" novalidate><h2 id="dlg-t">${novo ? `Adicionar ${e.um}` : `Editar ${e.um}`}</h2><div class="cmp">${e.campos.map(([k, n, o = {}]) => { const at = `name="${k}" ${o.obr ? 'required' : ''}`; const v = esc(x[k]);
    const c = o.tipo === 'sel' ? `<select ${at}>${o.op.map((p) => `<option ${p === x[k] ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : o.tipo === 'area' ? `<textarea ${at}>${v}</textarea>` : `<input ${at} type="${o.tipo === 'number' ? 'text' : o.tipo || 'text'}" ${o.tipo === 'number' ? 'inputmode="numeric"' : ''} ${o.lista ? `list="dl-${k}"` : ''} value="${v}">${o.lista ? `<datalist id="dl-${k}">${[...new Set(S.dados[col].map((i) => i[k]))].map((p) => `<option value="${esc(p)}">`).join('')}</datalist>` : ''}`;
    return `<label class="campo ${o.ch ? 'ch' : ''}"><span>${n}</span>${c}</label>`; }).join('')}</div><p class="erro" role="alert"></p><div class="rod">${novo || e.fixo ? '' : '<button type="button" class="btn perigo" data-excluir>Excluir</button>'}<button type="button" class="btn" data-fechar>Cancelar</button><button class="btn p">${novo ? 'Adicionar' : 'Aplicar'}</button></div></form>`;
  dlg.showModal();
}
/* aceita 53.302,50 · 53302,5 · 53302.5 */
function numero(t) {
  let s = String(t).replace(/[R$\s]/g, '');
  if (!s) return null;
  s = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}
dlg.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const { col, id } = editando, e = ESQ[col], f = ev.target, v = {};
  const falha = (k, m) => { $('.erro', f).textContent = m; f.elements[k].focus(); };
  for (const [k, n, o = {}] of e.campos) {
    let t = f.elements[k].value.trim();
    if (o.obr && !t) return falha(k, `Preencha o campo “${n}”.`);
    if (o.tipo === 'number') { t = numero(t); if (Number.isNaN(t)) return falha(k, `Use só números em “${n}”.`); }
    if (o.tipo === 'url' && t && !linkSeguro(t)) return falha(k, 'O link precisa começar com https://');
    v[k] = t;
  }
  if (col === 'conteudos') { const d = deIso(v.semana).getDay(); v.semana = maisDias(v.semana, d === 0 ? -6 : 1 - d); }
  if (v.inicio && v.fim && v.fim < v.inicio) return falha('fim', 'O fim precisa ser depois do início.');
  if (id && S.equipe && (col === 'tarefas' || col === 'conteudos')) {
    const antes = lista(col).find((i) => i.id === id), m = {};
    for (const k of ['status', 'obs']) { if ((antes[k] || '') !== v[k]) m[k] = v[k]; delete v[k]; }
    if (Object.keys(m).length) S.equipe.anotar(id, m, S.nome);
  }
  if (id) Object.assign(S.dados[col].find((i) => i.id === id), v);
  else S.dados[col].push({ id: crypto.randomUUID().slice(0, 8), ...v });
  dlg.close(); redesenhar();
});
function redesenhar() { const y = scrollY; desenhar(); scrollTo(0, y); }

let tAviso;
function aviso(m, ruim) { clearTimeout(tAviso); $('#aviso').innerHTML = `<div class="${ruim ? 'ruim' : ''}">${esc(m)}</div>`; tAviso = setTimeout(() => { $('#aviso').innerHTML = ''; }, ruim ? 9000 : 5000); }

async function publicar(senhaNova) {
  if (S.salvando) return false;
  S.salvando = true; redesenhar();
  let ok = false;
  try {
    // o que vai para o ar é esta foto dos dados; edições feitas durante o envio continuam pendentes
    const foto = JSON.parse(JSON.stringify(S.dados));
    foto.atualizadoEm = new Date().toISOString();
    const pac = await cifrar(foto, senhaNova || S.senha);
    S.admin.sha = await gh.gravar(S.admin.token, pac, S.admin.sha, 'Atualiza os dados do painel');
    S.dados.atualizadoEm = foto.atualizadoEm;
    S.original = JSON.stringify(foto);
    if (senhaNova) { S.senha = senhaNova; for (const g of [sessionStorage, localStorage]) if (g.getItem('painel27.senha')) g.setItem('painel27.senha', senhaNova); }
    ok = true;
    aviso('Publicado. A equipe vê a mudança em cerca de um minuto, ao abrir ou recarregar o painel.');
  } catch (e) {
    aviso(e.message === 'conflito' ? 'Outra pessoa publicou antes de você. Baixe uma cópia em “Senha e cópia”, use Descartar para carregar a versão nova e refaça sua mudança.' : e.message, true);
  }
  S.salvando = false; redesenhar();
  return ok;
}
function criarEquipe(eq) {
  return new Equipe(eq, (m) => {
    const ativo = document.activeElement, k = ativo?.dataset?.lanca;
    if (m === 'Salvo' && !dlg.open && !/^(INPUT|TEXTAREA)$/.test(ativo?.tagName)) {
      redesenhar(); // atualiza contagens e quem mexeu
      if (k) $(`[data-lanca="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
    }
    const e = $('#estado'); if (e) e.textContent = m;
  });
}
async function ligarEquipe() {
  const eq = S.dados.equipe;
  if (!eq) { S.equipe = null; return; }
  if (S.equipe?.token === eq.token) return;
  const nova = criarEquipe(eq);
  try { await nova.carregar(); S.equipe = nova; } catch (e) {
    S.equipe = null;
    aviso(e.status === 0 ? e.message : 'Não foi possível carregar o preenchimento da equipe. O token da equipe pode ter vencido; avise quem administra o painel.', true);
  }
}
/* busca o que os colegas mudaram, sem atrapalhar quem está digitando */
async function sincronizar() {
  const eq = S.equipe;
  if (!eq || document.hidden || eq.pendente || S.salvando) return;
  try { if (!(await eq.carregar())) return; } catch { return; }
  if (S.equipe === eq && !eq.pendente && !dlg.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) redesenhar();
}
setInterval(sincronizar, 45000);
addEventListener('focus', sincronizar);
async function entrarAdmin(token) {
  const pode = await gh.podeGravar(token);
  if (!pode) throw new gh.ErroGitHub(403, 'Este token não tem permissão para gravar neste repositório.');
  const { sha, pacote } = await gh.ler(token);
  let dados;
  try { dados = atualizar(await decifrar(pacote, S.senha)); } catch { throw new Error('A senha da equipe mudou. Saia do painel e entre com a senha nova.'); }
  S.admin = { token, sha }; S.dados = dados; S.original = JSON.stringify(dados);
  await ligarEquipe();
}

/* ---------- eventos ---------- */
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('button,a'); if (!b) return;
  const d = b.dataset;
  if (d.mes) { S.mes = Number(d.mes); if (rota() === 'inicio' || rota() === 'conteudo') redesenhar(); else location.hash = 'conteudo'; }
  else if (d.vaimes) S.mes = Number(d.vaimes);
  else if (d.ed) { const [c, id] = d.ed.split(':'); abrir(c, id); }
  else if (d.novo) abrir(d.novo);
  else if (d.aba) { S.aba = d.aba; S.busca = ''; redesenhar(); }
  else if ('desligar' in d) {
    if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = 'Desligar mesmo?'; return; }
    if (S.equipe?.pendente) return aviso('Espere terminar de salvar e tente de novo.', true);
    for (const col of ['tarefas', 'conteudos']) S.dados[col] = lista(col).map(({ por, em, ...x }) => x);
    delete S.dados.equipe; S.equipe = null;
    if (await publicar()) aviso('Desligado. O que a equipe preencheu ficou no plano.');
  } else if ('fechar' in d) dlg.close();
  else if ('excluir' in d) {
    if (b.dataset.certeza) { const { col, id } = editando; S.dados[col] = S.dados[col].filter((i) => i.id !== id); dlg.close(); redesenhar(); } else { b.dataset.certeza = 1; b.textContent = 'Excluir mesmo?'; }
  } else if ('publicar' in d) publicar();
  else if ('descartar' in d) {
    if (!b.dataset.certeza) { b.dataset.certeza = 1; b.textContent = 'Descartar tudo?'; return; }
    S.dados = JSON.parse(S.original); redesenhar();
    try { await entrarAdmin(S.admin.token); redesenhar(); } catch (e) { aviso(e.message, true); }
  } else if ('baixar' in d) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S.dados, equipe: undefined, tarefas: lista('tarefas'), conteudos: lista('conteudos') }, null, 1)], { type: 'application/json' })); a.download = `painel-2027-${hoje()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } else if ('sair' in d) {
    if (sujo()) return aviso('Publique ou descarte as alterações antes de sair.', true);
    if (S.equipe?.pendente) return aviso('Espere terminar de salvar antes de sair.', true);
    for (const g of [sessionStorage, localStorage]) { g.removeItem('painel27.token'); if (!S.admin) g.removeItem('painel27.senha'); }
    if (S.admin) { S.admin = null; redesenhar(); } else { S.dados = null; S.equipe = null; S.senha = ''; porta(); }
  }
});
document.addEventListener('change', (ev) => {
  const d = ev.target.dataset, v = ev.target.value;
  const n = () => { const x = numero(v); if (Number.isNaN(x)) { aviso('Use só números, como 53.302,50.', true); redesenhar(); } return x; };
  if (d.lanca?.endsWith(':status')) lancar(d.lanca, v);
  else if ('nome' in d) { S.nome = v.trim(); localStorage.setItem('painel27.nome', S.nome); }
  else if (d.f) { S.filtro[d.f] = v; redesenhar(); }
  else if (d.t) { S[d.t] = v; redesenhar(); }
  else if (d.fechado) { S.dados.historico[d.fechado].estimativa = !ev.target.checked; atualizaBarra(); }
  else if (d.res || d.meta || d.marco || d.hist) {
    const x = n(); if (Number.isNaN(x)) return;
    if (d.res) { const [i, k] = d.res.split(':'); S.dados.resultados[i][k] = x; $$('[data-res$=":metaBazar"]').forEach((e, j) => { e.placeholder = Math.round(metaMes(j)); }); }
    else if (x == null) { aviso('Este campo não pode ficar vazio.', true); return redesenhar(); }
    else if (d.meta) S.dados.metas[d.meta] = x;
    else if (d.marco) { const [i, k] = d.marco.split(':'); S.dados.marcos[i][k] = x; }
    else S.dados.historico[d.hist].valor = x;
    atualizaBarra();
  }
});
/* troca só a barra, para não tirar o foco de quem está digitando */
function atualizaBarra() { $('.salvar')?.remove(); $('#app').insertAdjacentHTML('beforeend', barraSalvar()); }
document.addEventListener('input', (ev) => {
  const lan = ev.target.dataset.lanca;
  if (lan?.endsWith(':obs')) { lancar(lan, ev.target.value); return; }
  if (!('busca' in ev.target.dataset)) return;
  S.busca = ev.target.value; const q = S.busca.toLowerCase();
  $('#res-lista').innerHTML = itensLista(S.aba, lista(S.aba).filter((x) => !q || JSON.stringify(Object.values(x)).toLowerCase().includes(q)));
});
document.addEventListener('submit', async (ev) => {
  const f = ev.target; if (f === $('form', dlg)) return;
  ev.preventDefault();
  const b = $('button', f), er = $('.erro', f); er.textContent = ''; b.disabled = true;
  try {
    if (f.id === 'f-porta') {
      const s = f.elements.senha.value;
      await abrirPainel(s);
      (f.elements.lembrar.checked ? localStorage : sessionStorage).setItem('painel27.senha', normalizar(s));
      desenhar();
    } else if (f.id === 'f-token') {
      const t = f.elements.token.value.trim(), g = f.elements.lembrar.checked ? localStorage : sessionStorage;
      await entrarAdmin(t); g.setItem('painel27.token', t); desenhar();
    } else if (f.id === 'f-equipe') {
      const t = f.elements.token.value.trim();
      if (t === S.admin.token) throw new Error('Este é o seu token de administrador. Crie um só para a equipe.');
      if (!(await gh.repositorio(t, gh.EQUIPE)).private) throw new Error(`O repositório ${CONFIG.equipe.repositorio} está público. Mude para privado e tente de novo.`);
      const eq = { token: t, chave: S.dados.equipe?.chave || crypto.randomUUID() + crypto.randomUUID() };
      const novo = criarEquipe(eq);
      await novo.carregar();
      // grava de verdade para provar que o token tem permissão
      novo.sha = await gh.gravar(t, await cifrar({ itens: novo.itens }, eq.chave), novo.sha, 'Libera o preenchimento da equipe', gh.EQUIPE);
      S.dados.equipe = eq; S.equipe = novo;
      if (await publicar()) aviso('Liberado. Em cerca de um minuto, a equipe já pode preencher só com a senha.');
    } else if (f.id === 'f-senha') {
      const s = normalizar(f.elements.s.value);
      if (s.length < 16) throw new Error('Use pelo menos 16 letras.');
      if (await publicar(s)) aviso(S.dados.equipe ? 'Senha trocada. Para bloquear quem tinha a antiga, troque também o token em “Acesso da equipe”.' : 'Senha trocada. Avise a equipe da senha nova.');
    }
  } catch (e) { er.textContent = e.message === 'senha' ? 'Senha incorreta. Confira com quem administra o painel.' : e.message; }
  b.disabled = false;
});
const tip = $('#tip');
function mostraTip(el, x, y) { tip.textContent = el.dataset.tip; tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + 'px'; tip.style.top = Math.max(8, y - r.height - 12) + 'px'; }
document.addEventListener('pointermove', (ev) => { const e = ev.target.closest?.('[data-tip]'); if (e) mostraTip(e, ev.clientX, ev.clientY); else tip.hidden = true; });
document.addEventListener('focusin', (ev) => { const e = ev.target.closest?.('[data-tip]'); if (e) { const r = e.getBoundingClientRect(); mostraTip(e, r.left, r.top); } else tip.hidden = true; });
addEventListener('hashchange', () => { desenhar(); scrollTo(0, 0); $('main')?.focus({ preventScroll: true }); });
addEventListener('beforeunload', (ev) => { if (S.dados && (sujo() || S.equipe?.pendente)) ev.preventDefault(); });

/* ---------- entrada ---------- */
const CORES = ['#fff', '#7a4fb3', '#b592d9', '#2b7fd0', '#ef7d1e', '#2f9a55', '#f3c623', '#b592d9', '#f3c623', '#e8699f', '#1d5fae', '#cf2431'];
function porta() {
  document.title = 'Painel 2027 · Centro Integrado';
  $('#app').innerHTML = `<div class="porta"><div class="faixa" aria-hidden="true">${CORES.map((c) => `<i style="--c:${c}"><span class="cor"></span></i>`).join('')}</div><form id="f-porta"><div><h1>Painel 2027</h1><p class="sub">Centro Integrado João de Paula</p></div><label class="campo"><span>Senha da equipe</span><input type="password" name="senha" required autocomplete="current-password" autofocus></label><label class="marcar"><input type="checkbox" name="lembrar"> Lembrar neste aparelho</label><p class="erro" role="alert"></p><button class="btn p">Abrir o painel</button></form></div>`;
}
async function abrirPainel(senha) {
  let pac;
  try { const r = await fetch(`data/plano.enc.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw 0; pac = await r.json(); } catch { throw new Error('Não foi possível carregar os dados. Confira a internet e recarregue a página.'); }
  S.dados = atualizar(await decifrar(pac, senha)); S.senha = normalizar(senha); S.mes = mesAtual();
  await ligarEquipe();
}
(async () => {
  if (!globalThis.crypto?.subtle) { $('#app').innerHTML = '<p class="carregando">Abra o painel pelo endereço que começa com https://</p>'; return; }
  const guardada = sessionStorage.getItem('painel27.senha') || localStorage.getItem('painel27.senha');
  if (!guardada) return porta();
  try { await abrirPainel(guardada); } catch (e) { porta(); if (e.message !== 'senha') $('.erro').textContent = e.message; return; }
  const token = sessionStorage.getItem('painel27.token') || localStorage.getItem('painel27.token');
  if (token) { try { await entrarAdmin(token); } catch (e) { aviso(e.message, true); } }
  desenhar();
})();
