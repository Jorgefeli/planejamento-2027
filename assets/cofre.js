// Criptografia dos dados: a senha da equipe vira uma chave AES-256 (PBKDF2 + AES-GCM).
// O repositório só recebe o conteúdo cifrado.
export const ITERACOES = 600000;
const b64 = (buf) => {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
};
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const normalizar = (senha) => senha.normalize('NFC').trim().toLowerCase().replace(/\s+/g, '-');

async function chave(senha, sal, iteracoes) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizar(senha)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function cifrar(dados, senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await chave(senha, sal, ITERACOES);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(dados)));
  return { formato: 1, iteracoes: ITERACOES, sal: b64(sal), iv: b64(iv), dados: b64(c) };
}
export async function decifrar(pacote, senha) {
  const k = await chave(senha, deB64(pacote.sal), pacote.iteracoes);
  let claro;
  try {
    claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(pacote.iv) }, k, deB64(pacote.dados));
  } catch {
    throw new Error('senha');
  }
  return JSON.parse(new TextDecoder().decode(claro));
}
export const textoParaB64 = (t) => b64(new TextEncoder().encode(t));
