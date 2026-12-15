import type { Router } from 'express';
import type { Collection } from '../services/storage';

type Base = { obrigatorio?: boolean };

/** Descrição de um campo. A validação, os valores padrão e os limites vêm daqui. */
export type Campo =
  | (Base & { tipo: 'texto'; max: number; padrao?: string })
  | (Base & { tipo: 'inteiro'; min?: number; max?: number; padrao?: number })
  | (Base & { tipo: 'numero'; min?: number; max?: number; padrao?: number })
  | (Base & { tipo: 'booleano'; padrao?: boolean })
  | (Base & { tipo: 'lista'; maxItens: number; maxTexto: number; padrao?: string[] })
  | (Base & { tipo: 'json'; validar: (v: unknown) => unknown; padrao?: unknown })
  | (Base & { tipo: 'enum'; valores: readonly string[]; padrao?: string });

export type Schema = Record<string, Campo>;

export interface RotasExtrasCtx<T extends { id: string }> {
  /** Router montado em /api (rotas públicas). */
  publico: Router;
  /** Router montado em /api/admin (já exige login de administrador). */
  admin: Router;
  colecao: Collection<T>;
}

export interface ResourceDef<T extends { id: string } = any> {
  /** Nome no plural, minúsculo, vira a URL e o arquivo JSON: "tarefas" → /api/tarefas e data/tarefas.json. */
  nome: string;
  /** 'publica': GET sem login em /api/<nome>. 'admin': leitura só em /api/admin/<nome>. */
  leitura: 'publica' | 'admin';
  /** Todos os campos de T, exceto `id`. O compilador acusa campo esquecido. */
  schema: { [K in keyof Omit<T, 'id'>]-?: Campo };
  /** Transforma o registro antes de responder (ex.: montar URL pública, esconder campo interno). */
  paraApi?: (item: T) => unknown;
  /** Rotas específicas do recurso (ex.: GET /tarefas/abertas). Registre-as aqui, não em routes/index.ts. */
  rotasExtras?: (ctx: RotasExtrasCtx<T>) => void;
}

export type AnyResource = ResourceDef<any>;

const RESERVADOS = new Set(['auth', 'admin', 'health']);

export function defineResource<T extends { id: string }>(def: ResourceDef<T>): ResourceDef<T> {
  if (!/^[a-z][a-z0-9-]*$/.test(def.nome)) throw new Error(`Nome de recurso inválido: "${def.nome}" (use minúsculas, números e hífen).`);
  if (RESERVADOS.has(def.nome)) throw new Error(`"${def.nome}" é um nome reservado.`);
  return def;
}
