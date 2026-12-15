import type { Campo, Schema } from '../resources/define';
import { HttpError } from './errors';

type Detalhe = { campo: string; mensagem: string };
type Resultado = { ok: true; valor: unknown } | { ok: false; mensagem: string };

const ok = (valor: unknown): Resultado => ({ ok: true, valor });
const nok = (mensagem: string): Resultado => ({ ok: false, mensagem });

/** Valor usado na criação quando o campo é opcional, não foi enviado e não tem `padrao`. */
const zero = (c: Campo): unknown => {
  switch (c.tipo) {
    case 'texto': return '';
    case 'inteiro':
    case 'numero': return 0;
    case 'booleano': return false;
    case 'lista': return [];
    case 'enum': return c.valores[0];
    case 'json': return c.padrao ?? null;
  }
};

function validarCampo(c: Campo, v: unknown): Resultado {
  switch (c.tipo) {
    case 'texto': {
      if (typeof v !== 'string') return nok('Deve ser um texto.');
      const t = v.trim();
      if (c.obrigatorio && !t) return nok('Não pode ficar vazio.');
      if (t.length > c.max) return nok(`Máximo de ${c.max} caracteres.`);
      return ok(t);
    }
    case 'inteiro':
    case 'numero': {
      const tipoOk = typeof v === 'number' && Number.isFinite(v) && (c.tipo === 'numero' || Number.isInteger(v));
      const min = c.min ?? (c.tipo === 'inteiro' ? 0 : -Infinity);
      const max = c.max ?? Number.MAX_SAFE_INTEGER;
      if (!tipoOk || (v as number) < min || (v as number) > max) {
        const faixa = `${Number.isFinite(min) ? min : '-∞'} e ${max === Number.MAX_SAFE_INTEGER ? '∞' : max}`;
        return nok(`Deve ser um número${c.tipo === 'inteiro' ? ' inteiro' : ''} entre ${faixa}.`);
      }
      return ok(v);
    }
    case 'booleano':
      return typeof v === 'boolean' ? ok(v) : nok('Deve ser verdadeiro ou falso.');
    case 'lista': {
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) return nok('Deve ser uma lista de textos.');
      const itens = Array.from(new Set((v as string[]).map((x) => x.trim()).filter(Boolean)));
      if (itens.length > c.maxItens) return nok(`Máximo de ${c.maxItens} itens.`);
      if (itens.some((x) => x.length > c.maxTexto)) return nok(`Cada item pode ter no máximo ${c.maxTexto} caracteres.`);
      return ok(itens);
    }
    case 'json':
      try {
        return ok(c.validar(v));
      } catch (e) {
        return nok((e as Error).message);
      }
    case 'enum':
      return typeof v === 'string' && c.valores.includes(v) ? ok(v) : nok(`Use um destes valores: ${c.valores.join(', ')}.`);
  }
}

/**
 * Valida o corpo de criação (campos obrigatórios presentes; os demais recebem o valor padrão) ou de atualização
 * (parcial, não pode ser vazia). Só os campos do schema são aceitos: `id` e quaisquer extras são descartados.
 * Textos são aparados (trim). Erros viram HttpError 400 com a lista `detalhes: [{ campo, mensagem }]`.
 */
export function validateBySchema(schema: Schema, body: unknown, modo: 'create' | 'update'): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'Corpo da requisição inválido. Envie um objeto JSON.');
  }
  const src = body as Record<string, unknown>;
  const erros: Detalhe[] = [];
  const out: Record<string, unknown> = {};

  for (const [campo, c] of Object.entries(schema)) {
    const v = src[campo];
    if (v === undefined) {
      if (modo === 'create') {
        if (c.padrao !== undefined) out[campo] = c.padrao;
        else if (c.obrigatorio) erros.push({ campo, mensagem: 'Campo obrigatório.' });
        else out[campo] = zero(c);
      }
      continue;
    }
    const r = validarCampo(c, v);
    if (r.ok) out[campo] = r.valor;
    else erros.push({ campo, mensagem: r.mensagem });
  }

  if (erros.length) throw new HttpError(400, 'Dados inválidos.', erros);
  if (modo === 'update' && Object.keys(out).length === 0) throw new HttpError(400, 'Nenhum campo válido para atualizar.');
  return out;
}
