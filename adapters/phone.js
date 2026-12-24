// The link to XO's Android app. In a normal browser there is no link and this returns null.
// `act` does things on the phone, so only the runner may use it. The rest only reads,
// listens after a tap, or cancels something that was already allowed.

export function connectPhone(win = window) {
  const native = win.XOPhone;
  if (!native) return null;
  // The app writes this into XO's own page only, so a prototype's frame cannot use the phone.
  const secret = win.document.querySelector('meta[name=xo-phone]')?.content ?? '';
  const ask = (reply) => {
    const { error, value } = JSON.parse(reply);
    if (error) throw new Error(error);
    return value;
  };
  return {
    act: (what, details) => ask(native.act(secret, what, JSON.stringify(details))),
    apps: () => ask(native.apps(secret)),
    upcoming: () => ask(native.upcoming(secret)),
    cancel: (id) => ask(native.cancel(secret, id)),
    listen: () => ask(native.listen(secret)),
    openAppSettings: () => ask(native.openAppSettings(secret)),
    ready: () => ask(native.ready(secret)),
    on: (handler) => win.addEventListener('xophone', (e) => handler(e.detail)),
  };
}
