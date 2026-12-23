import { DomainError } from '../domain/tree';

const FULL_SIZE = 1280;
const THUMB_SIZE = 160;

async function toJpeg(image: HTMLImageElement, maxSize: number): Promise<ArrayBuffer> {
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new DomainError('Das Foto konnte nicht verkleinert werden.');
  // JPEG kennt keine Transparenz; ohne Hintergrund würde sie schwarz
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.8));
  if (!blob) throw new DomainError('Das Foto konnte nicht verkleinert werden.');
  return blob.arrayBuffer();
}

async function withImage<T>(source: Blob, use: (image: HTMLImageElement) => Promise<T>): Promise<T> {
  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new DomainError('Diese Datei ist kein Bild, das der Browser öffnen kann.');
    }
    return await use(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Verkleinert ein Foto und erzeugt das Vorschaubild. Durch das Neuzeichnen stimmt die Drehung,
 * und Zusatzdaten wie der Aufnahmeort werden nicht übernommen.
 */
export function prepareImage(file: Blob): Promise<{ full: ArrayBuffer; thumb: ArrayBuffer }> {
  return withImage(file, async (image) => ({
    full: await toJpeg(image, FULL_SIZE),
    thumb: await toJpeg(image, THUMB_SIZE),
  }));
}

export function createThumb(full: ArrayBuffer): Promise<ArrayBuffer> {
  return withImage(new Blob([full], { type: 'image/jpeg' }), (image) => toJpeg(image, THUMB_SIZE));
}
