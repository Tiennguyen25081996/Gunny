import type { MapId } from '../types/game';

const images = new Map<string, HTMLImageElement>();

export function getArt(id: MapId | 'mascot' | 'earth' | `gear/${string}` | `town/${string}`): HTMLImageElement | undefined {
  if (typeof Image === 'undefined') return;
  let image = images.get(id);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = '/art/' + id + '.webp';
    images.set(id, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : undefined;
}

export function drawScene(
  ctx: CanvasRenderingContext2D, id: MapId, width: number, height: number
): boolean {
  const image = getArt(id);
  if (!image) return false;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return true;
}
