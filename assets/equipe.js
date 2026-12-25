// Preenchimento da equipe: situação e observações, gravadas à parte do plano.
// O token (que só alcança o repositório da equipe) e a chave vêm dentro do plano cifrado.
import { cifrar, decifrar } from './cofre.js';
import * as gh from './github.js';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export class Equipe {
  constructor({ token, chave }, aoMudar) {
    Object.assign(this, { token, chave, aoMudar, itens: {}, pendentes: {}, sha: null, estado: '', timer: 0, gravando: false });
  }
  async carregar() {
    try {
      const { sha, pacote } = await gh.ler(this.token, gh.EQUIPE);
      if (sha === this.sha) return false;
      this.itens = (await decifrar(pacote, this.chave)).itens;
      this.sha = sha;
      return true;
    } catch (e) {
      if (e.status !== 404) throw e;
      await gh.repositorio(this.token, gh.EQUIPE); // repositório vazio é normal; inexistente é erro
      this.itens = {}; this.sha = null;
      return true;
    }
  }
  de(x) {
    const a = this.itens[x.id], b = this.pendentes[x.id];
    return a || b ? { ...x, ...a, ...b } : x;
  }
  get pendente() { return this.gravando || Object.keys(this.pendentes).length > 0; }
  anotar(id, campos, por) {
    this.pendentes[id] = { ...this.pendentes[id], ...campos, por, em: new Date().toISOString() };
    this.mudar('Salvando…');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.enviar(), 1000);
  }
  mudar(estado) { this.estado = estado; this.aoMudar(estado); }
  juntar(lote) {
    const r = { ...this.itens };
    for (const [id, c] of Object.entries(lote)) r[id] = { ...r[id], ...c };
    return r;
  }
  async enviar() {
    if (this.gravando || !Object.keys(this.pendentes).length) return;
    this.gravando = true;
    const lote = { ...this.pendentes };
    try {
      for (let tentativa = 1; ; tentativa++) {
        // junta campo a campo com o que está gravado, então pessoas diferentes não se sobrescrevem
        const itens = this.juntar(lote);
        try {
          this.sha = await gh.gravar(this.token, await cifrar({ itens }, this.chave), this.sha, 'Atualiza o preenchimento da equipe', gh.EQUIPE);
          this.itens = itens;
          break;
        } catch (e) {
          if (e.message !== 'conflito' || tentativa === 6) throw e;
          await espera(250 * tentativa + Math.random() * 400);
          await this.carregar();
        }
      }
      // sai da fila só o que não mudou de novo durante o envio
      const resta = {};
      for (const [id, c] of Object.entries(this.pendentes)) if (c !== lote[id]) resta[id] = c;
      this.pendentes = resta;
      this.gravando = false;
      if (Object.keys(resta).length) this.enviar(); else this.mudar('Salvo');
    } catch (e) {
      this.gravando = false;
      this.mudar(e.message === 'conflito' ? 'Muita gente salvando ao mesmo tempo.' : e.message);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.enviar(), 15000);
    }
  }
}
