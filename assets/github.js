// Leitura e gravação do arquivo de dados pela API do GitHub, com o token do administrador.
import { CONFIG } from './config.js';
import { textoParaB64 } from './cofre.js';
const base = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}`;
const url = `${base}/contents/${CONFIG.arquivo}`;
const cab = (token, accept = 'application/vnd.github+json') => ({ Authorization: `Bearer ${token}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' });
export class ErroGitHub extends Error { constructor(status, m) { super(m); this.status = status; } }
async function pedir(u, op) {
  let r;
  try { r = await fetch(u, { cache: 'no-store', ...op }); } catch { throw new ErroGitHub(0, 'Sem conexão com o GitHub. Confira a internet e tente de novo.'); }
  if (r.ok) return r.json();
  const m = { 401: 'O GitHub recusou o token. Ele pode ter vencido ou sido copiado pela metade.',
    403: 'Este token não tem permissão para gravar neste repositório.',
    404: 'O token não enxerga o repositório do painel. Confira se ele foi criado para esse repositório.',
    409: 'conflito', 422: 'conflito' }[r.status] || `O GitHub respondeu com erro ${r.status}. Tente de novo em alguns minutos.`;
  throw new ErroGitHub(r.status, m);
}
export async function ler(token) {
  const j = await pedir(`${url}?ref=${CONFIG.ramo}`, { headers: cab(token) });
  return { sha: j.sha, pacote: JSON.parse(atob(j.content.replace(/\s/g, ''))) };
}
export async function podeGravar(token) {
  const j = await pedir(base, { headers: cab(token) });
  return Boolean(j.permissions && j.permissions.push);
}
export async function gravar(token, pacote, sha, mensagem) {
  const j = await pedir(url, { method: 'PUT', headers: cab(token), body: JSON.stringify({
    message: mensagem, content: textoParaB64(JSON.stringify(pacote) + '\n'), sha, branch: CONFIG.ramo }) });
  return j.content.sha;
}
