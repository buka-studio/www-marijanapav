import { photos } from '../photos';

export const PHOTO_COUNT = photos.length;
export const PHOTO_GAP_PX = 16;

export function wrapPhoto(index: number) {
  return ((index % PHOTO_COUNT) + PHOTO_COUNT) % PHOTO_COUNT;
}

export function nearestPhotoScroll(from: number, index: number, stride: number) {
  const loop = PHOTO_COUNT * stride;
  const target = Math.floor(from / loop) * loop + index * stride;
  const distance = target - from;

  if (distance > loop / 2) {
    return target - loop;
  }
  if (distance < -loop / 2) {
    return target + loop;
  }
  return target;
}
