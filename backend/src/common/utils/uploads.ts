import { StreamableFile } from '@nestjs/common';
import type { Response } from 'express';

/** Sends a private image: never cached by shared caches, never sniffed. */
export function sendPrivateImage(
  res: Response,
  img: { bytes: Buffer; mimeType: string },
): StreamableFile {
  res.set({
    'Content-Type': img.mimeType,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return new StreamableFile(img.bytes);
}
