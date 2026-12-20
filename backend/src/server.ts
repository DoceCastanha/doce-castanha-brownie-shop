import { supabaseAtivo, supabaseFaltando } from './services/supabase';
import 'dotenv/config';
import { ConfigError, loadConfig } from './config/env';
import { createApp, createServices } from './app';
import { verificarArmazenamento } from './services/storage';

async function main() {
  let config;
  try {
    config = loadConfig();
  } catch (e) {
    if (e instanceof ConfigError) {
      console.error(e.message);
      process.exit(1);
    }
    throw e;
  }

  // Falha cedo se o token do GitHub não enxerga o repositório, a branch não existe ou falta permissão de escrita.
  await verificarArmazenamento(config.storage);

  const services = createServices(config);
  if (process.env.NODE_ENV === 'production' && !supabaseAtivo()) throw new Error('Defina SUPABASE_URL e SUPABASE_SECRET_KEY.');
  console.log(supabaseAtivo() ? 'Supabase: ativo (produtos e pedidos).' : `Supabase: INATIVO (faltando ${supabaseFaltando().join(', ')}). Produtos vêm de arquivo/GitHub e pedidos ficam indisponíveis.`);
  // Supabase é a fonte; o catalogo.json é regerado inteiro. Se o GitHub falhar, tenta de novo a cada minuto.
  const sincronizar = () => services.catalogo.publicar().catch((e: Error) => console.error('[catalogo] sincronização:', e.message));
  await sincronizar();
  setInterval(() => void sincronizar(), 60_000).unref();
  const app = createApp(config, services);
  const server = app.listen(config.port, () => {
    console.log(`API no ar na porta ${config.port} (${config.nodeEnv}).`);
    console.log(`Dados: ${config.storage.driver === 'github' ? `GitHub ${config.storage.github!.owner}/${config.storage.github!.repo}@${config.storage.github!.branch}` : config.storage.dataDir}`);
  });

  const encerrar = () => server.close(() => process.exit(0));
  process.on('SIGTERM', encerrar);
  process.on('SIGINT', encerrar);
}

main().catch((e) => {
  console.error('Falha ao iniciar:', (e as Error).message);
  process.exit(1);
});
