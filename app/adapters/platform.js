// Which kind of device this is. An iPad reports itself as a Mac, so touch is checked too.
export function detectPlatform(nav = navigator) {
  if (/android/i.test(nav.userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(nav.userAgent) || (/macintosh/i.test(nav.userAgent) && nav.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}
