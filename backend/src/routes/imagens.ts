import express, { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import type { AuthService } from '../services/authService';
import { detectarImagem, enviarImagem } from '../services/imagens';
import { supabaseAtivo } from '../services/supabase';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/errors';

export function createImagensRouter(auth: AuthService): Router {
  const r = Router();
  // Corpo binário cru (sem dependência extra); o tipo real é conferido pelo conteúdo.
  r.post('/admin/imagens', authenticate(auth, 'admin'), express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '2mb' }), asyncHandler(async (req, res) => {
    if (!supabaseAtivo()) throw new HttpError(503, 'Envio de imagens indisponível: configure o Supabase.');
    const corpo: unknown = req.body;
    if (!Buffer.isBuffer(corpo) || !corpo.length) throw new HttpError(400, 'Envie uma imagem JPG, PNG ou WebP de até 2 MB.');
    const img = detectarImagem(corpo);
    if (!img) throw new HttpError(400, 'O arquivo não é uma imagem válida.');
    res.status(201).json({ url: await enviarImagem(corpo, img) });
  }));
  return r;
}
