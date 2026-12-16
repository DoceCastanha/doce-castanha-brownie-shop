import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config/env';
import { createApiRouter } from './routes';
import { createCatalogoRouter } from './routes/catalogo';
import { createEstoqueRouter } from './routes/estoque';
import { createImagensRouter } from './routes/imagens';
import { createPedidosRouter } from './routes/pedidos';
import { produtosNoSupabase, supabaseAtivo } from './services/supabase';
import { createCatalogo, publicarAoGravar } from './services/catalogo';
import { resources as resourcesPadrao } from './resources/registry';
import type { AnyResource } from './resources/define';
import { createAuthService } from './services/authService';
import { createCodeService } from './services/codeService';
import { createConsoleMailer, createResendMailer, type Mailer } from './services/mailer';
import { createCollectionFor, type Collection } from './services/storage';
import { errorHandler, notFound } from './middlewares/errorHandler';
import { requestLogger } from './middlewares/requestLogger';

export interface ServiceOverrides {
  mailer?: Mailer;
  /** Coleções prontas por nome de recurso (testes: GitHub falso, por exemplo). */
  colecoes?: Record<string, Collection<any>>;
}

export function createServices(config: Config, resources: AnyResource[] = resourcesPadrao, sobrescrever: ServiceOverrides = {}) {
  const colecoes: Record<string, Collection<any>> = {};
  for (const r of resources) colecoes[r.nome] = sobrescrever.colecoes?.[r.nome] ?? createCollectionFor(config.storage, r.nome);

  if (colecoes.produtos && supabaseAtivo()) colecoes.produtos = produtosNoSupabase();
  const catalogo = createCatalogo(config.storage, colecoes.produtos);
  if (colecoes.produtos) colecoes.produtos = publicarAoGravar(colecoes.produtos, catalogo.publicar);

  return {
    catalogo,
    auth: createAuthService({ jwtSecret: config.auth.jwtSecret, expiresIn: config.auth.jwtExpiresIn, adminEmails: config.auth.adminEmails }),
    codes: createCodeService({
      secret: config.auth.jwtSecret, ttlMs: config.auth.codeTtlMs, maxAttempts: config.auth.maxAttempts, cooldownMs: config.auth.resendCooldownMs,
    }),
    mailer:
      sobrescrever.mailer ??
      (config.mail.driver === 'resend' && config.mail.apiKey && config.mail.from
        ? createResendMailer({ apiKey: config.mail.apiKey, from: config.mail.from })
        : createConsoleMailer()),
    colecoes,
  };
}

export type Services = ReturnType<typeof createServices>;

export function createApp(config: Config, services?: Services, resources: AnyResource[] = resourcesPadrao): Express {
  const s = services ?? createServices(config, resources);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // atrás do proxy da hospedagem: req.ip passa a ser o IP real do cliente

  if (config.logRequests) app.use(requestLogger());
  app.use(helmet());

  const permitidas = new Set(config.corsOrigins);
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || permitidas.has(origin)),
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', createCatalogoRouter(s.auth, s.catalogo));
  app.use('/api', createImagensRouter(s.auth));
  app.use('/api', createEstoqueRouter(s.auth, s.catalogo));
  app.use('/api', createPedidosRouter(s.auth, s.catalogo, s.colecoes.produtos));
  app.use('/api', createApiRouter({
    auth: s.auth, codes: s.codes, mailer: s.mailer, colecoes: s.colecoes, resources,
    appName: config.appName, codeTtlMin: Math.round(config.auth.codeTtlMs / 60_000),
  }));

  app.use(notFound);
  app.use(errorHandler());
  return app;
}
