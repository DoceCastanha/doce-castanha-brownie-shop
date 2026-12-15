// Configurações da loja. Nada aqui é segredo (vai para o navegador).
export const STORE_CONFIG = {
  // WhatsApp da loja: DDI + DDD + número, só dígitos. PROVISÓRIO — troque pelo real.
  whatsappNumber: "5513992038180",
  instagram: "docecastanha_",
  email: "docecastanha1@gmail.com",
  // Repositório PÚBLICO do catálogo ("dono/repo"). Vazio = lê da API local (desenvolvimento).
  catalogRepo: String(import.meta.env["VITE_CATALOG_REPO"] || ""),
  catalogBranch: String(import.meta.env["VITE_CATALOG_BRANCH"] || "main"),
  catalogPath: "data/catalogo.json",
  // Tempo real: URL do Supabase e chave PUBLICÁVEL (sb_publishable_...). Nunca a secreta.
  realtimeUrl: String(import.meta.env["VITE_REALTIME_URL"] || ""),
  realtimeKey: String(import.meta.env["VITE_REALTIME_KEY"] || ""),
  // API do painel e dos pedidos. Em produção, coloque a URL do Render.
  apiUrl: String(import.meta.env["VITE_API_URL"] || "http://localhost:3001").replace(/\/+$/, ""),
};
