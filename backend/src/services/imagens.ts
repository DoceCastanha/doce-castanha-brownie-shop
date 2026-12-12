import { randomUUID } from 'node:crypto';
import { StorageError } from '../utils/errors';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Reconhece o tipo pelo conteúdo (o Content-Type enviado não é confiável). */
export function detectarImagem(b: Buffer): { mime: string; ext: string } | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.length > 12 && b.subarray(0, 8).equals(PNG)) return { mime: 'image/png', ext: 'png' };
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

/** Grava no bucket público `produtos` do Supabase Storage e devolve a URL pública. */
export async function enviarImagem(b: Buffer, img: { mime: string; ext: string }): Promise<string> {
  const base = (process.env.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SECRET_KEY ?? '';
  const nome = `${randomUUID()}.${img.ext}`;
  const res = await fetch(`${base}/storage/v1/object/produtos/${nome}`, {
    method: 'POST',
    headers: { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': img.mime, 'Cache-Control': 'max-age=31536000' },
    body: new Uint8Array(b),
    signal: AbortSignal.timeout(30_000),
  }).catch((e: Error) => {
    throw new StorageError(`Storage inacessível: ${e.message}`);
  });
  if (!res.ok) throw new StorageError(`Storage ${res.status}: ${(await res.text()).slice(0, 200)} (rodou sql/storage.sql?)`);
  return `${base}/storage/v1/object/public/produtos/${nome}`;
}
