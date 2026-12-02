import type { PreparedFile } from './api/types';

export const MAX_PDF = 20 * 1024 * 1024;
export const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_SIDE = 2000;

const mo = (n: number) => `${Math.round(n / 1024 / 1024)} Mo`;

function loadImage(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number; close: () => void }> {
  if ('createImageBitmap' in window) {
    return createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).then((b) => ({
      source: b,
      w: b.width,
      h: b.height,
      close: () => b.close(),
    }));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ source: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image illisible'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('compression impossible'))), 'image/jpeg', quality));
}

/** Redimensionne (2000 px max) et compresse une image en JPEG pour économiser le quota gratuit. */
async function compressImage(file: File): Promise<Blob> {
  const img = await loadImage(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.w, img.h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.w * scale));
    canvas.height = Math.max(1, Math.round(img.h * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // fond blanc (PNG transparents)
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
    let blob = await canvasToBlob(canvas, 0.85);
    if (blob.size > MAX_IMAGE) blob = await canvasToBlob(canvas, 0.65);
    return blob;
  } finally {
    img.close();
  }
}

/** Valide le fichier (PDF <= 20 Mo, image <= 10 Mo) et prépare l'envoi. Lève une Error en français. */
export async function prepareFile(file: File): Promise<PreparedFile> {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (isPdf) {
    if (file.size > MAX_PDF) throw new Error(`« ${file.name} » fait ${mo(file.size)} : un PDF ne doit pas dépasser 20 Mo.`);
    return { blob: file, kind: 'pdf', ext: 'pdf', contentType: 'application/pdf', originalName: file.name };
  }
  if (file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    let blob: Blob;
    try {
      blob = await compressImage(file);
    } catch {
      throw new Error(`« ${file.name} » : image illisible (formats conseillés : JPG, PNG).`);
    }
    if (blob.size > MAX_IMAGE) throw new Error(`« ${file.name} » reste trop lourd après compression (max 10 Mo).`);
    return { blob, kind: 'image', ext: 'jpg', contentType: 'image/jpeg', originalName: file.name };
  }
  throw new Error(`« ${file.name} » : format non pris en charge (PDF ou image uniquement).`);
}
