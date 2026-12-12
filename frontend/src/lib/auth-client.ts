// auth-client.ts: cliente do frontend para o login por código e para o CRUD admin.
// Funciona em qualquer frontend (Next.js, Vite...). Em sites estáticos roda só no navegador.
// Defina VITE_API_URL (ou ajuste API_URL) com a URL do backend, sem barra no final.

import { STORE_CONFIG } from "@/config/store";

const API_URL = STORE_CONFIG.apiUrl;
export const SESSAO_EXPIRADA = "dc:sessao-expirada";
const CHAVE_TOKEN = 'auth_token';

export interface Sessao { token: string; email: string; papel: 'admin' }

/** Erro com a mensagem em português vinda do backend (`{ erro }`), segura para exibir ao usuário. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly detalhes?: { campo: string; mensagem: string }[]) {
    super(message);
    this.name = 'ApiError';
  }
}

// sessionStorage: o login some ao fechar a aba. É mais seguro que localStorage, mas qualquer
// script malicioso na página (XSS) ainda poderia ler o token: não injete HTML não confiável.
export const getToken = (): string | null => {
  try { return sessionStorage.getItem(CHAVE_TOKEN); } catch { return null; }
};
const setToken = (t: string | null) => {
  try { t ? sessionStorage.setItem(CHAVE_TOKEN, t) : sessionStorage.removeItem(CHAVE_TOKEN); } catch { /* storage indisponível */ }
};
export const sair = () => setToken(null);

export async function chamar<T>(caminho: string, init: RequestInit = {}, autenticado = false): Promise<T> {
  const headers: Record<string, string> = { ...(init.body ? { 'Content-Type': 'application/json' } : {}) };
  if (autenticado) {
    const t = getToken();
    if (!t) throw new ApiError(401, 'Faça login para continuar.');
    headers["Authorization"] = `Bearer ${t}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${caminho}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string> | undefined) }, cache: 'no-store' });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }
  if (res.status === 204) return undefined as T;
  const corpo = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && autenticado) {
      sair();
      window.dispatchEvent(new Event(SESSAO_EXPIRADA));
    }
    throw new ApiError(res.status, corpo?.erro ?? 'Erro inesperado.', corpo?.detalhes);
  }
  return corpo as T;
}

/** Passo 1 do login: envia o código por e-mail. A resposta é a mesma para qualquer e-mail. */
export const pedirCodigo = (email: string) =>
  chamar<{ mensagem: string }>('/api/auth/request-code', { method: 'POST', body: JSON.stringify({ email }) });

/** Passo 2: troca o código pelo token e guarda a sessão. */
export async function verificarCodigo(email: string, codigo: string): Promise<Sessao> {
  const s = await chamar<Sessao>('/api/auth/verify-code', { method: 'POST', body: JSON.stringify({ email, codigo }) });
  setToken(s.token);
  return s;
}

/** Confere se o token guardado ainda vale (útil ao abrir o painel). */
export const quemSou = () => chamar<{ email: string; papel: 'admin' }>('/api/auth/me', {}, true);

/** CRUD de um recurso. `Tipo` é o registro com `id`; `Entrada` é o corpo de criação/edição. */
export function recurso<Tipo extends { id: string }, Entrada = Omit<Tipo, 'id'>>(nome: string) {
  return {
    /** Leitura pública (só existe se o recurso tem leitura: 'publica'). */
    listarPublico: () => chamar<Tipo[]>(`/api/${nome}`),
    buscarPublico: (id: string) => chamar<Tipo>(`/api/${nome}/${encodeURIComponent(id)}`),
    /** Painel (exige login). */
    listar: () => chamar<Tipo[]>(`/api/admin/${nome}`, {}, true),
    criar: (dados: Entrada) => chamar<Tipo>(`/api/admin/${nome}`, { method: 'POST', body: JSON.stringify(dados) }, true),
    atualizar: (id: string, dados: Partial<Entrada>) =>
      chamar<Tipo>(`/api/admin/${nome}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(dados) }, true),
    excluir: (id: string) => chamar<void>(`/api/admin/${nome}/${encodeURIComponent(id)}`, { method: 'DELETE' }, true),
  };
}

// Exemplo:
//   const tarefas = recurso<Tarefa>('tarefas');
//   await pedirCodigo('voce@exemplo.com');           // usuário digita o código recebido
//   await verificarCodigo('voce@exemplo.com', '123456');
//   const lista = await tarefas.listar();
//   try { await tarefas.criar({ ... }); } catch (e) { if (e instanceof ApiError) mostrar(e.message, e.detalhes); }

/** Reduz a foto no navegador (até 1000 px, JPEG) e envia ao backend. Devolve a URL pública. */
export async function enviarImagem(arquivo: File): Promise<string> {
  const t = getToken();
  if (!t) throw new ApiError(401, 'Faça login para continuar.');
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(arquivo); } catch { throw new ApiError(400, 'Não foi possível ler essa imagem. Use JPG, PNG ou WebP.'); }
  const esc = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * esc);
  canvas.height = Math.round(bmp.height * esc);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // PNG transparente vira fundo branco no JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new ApiError(400, 'Não foi possível preparar a imagem.');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/admin/imagens`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', Authorization: `Bearer ${t}` }, body: blob });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }
  const corpo = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) { sair(); window.dispatchEvent(new Event(SESSAO_EXPIRADA)); }
    throw new ApiError(res.status, corpo?.erro ?? 'Falha ao enviar a imagem.');
  }
  return corpo.url as string;
}
