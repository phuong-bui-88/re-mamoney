const MOBILE_UA = /android|iphone|ipad|ipod|iemobile|blackberry/i;

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined' || !navigator.userAgent) return false;
  if (MOBILE_UA.test(navigator.userAgent)) return true;
  // iPadOS / "Request Desktop Website" sends a desktop UA ("Macintosh") but the
  // device is still touch-first: coarse pointer + multi-touch gives it away.
  const coarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const multiTouch = (navigator.maxTouchPoints ?? 0) > 1;
  return coarsePointer && multiTouch;
}
