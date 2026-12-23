// The link to XO's Android app. In a normal browser there is no link and this returns null.
// `act` does things on the phone, so only the runner may use it. The rest only reads,
// listens after a tap, or cancels something that was already allowed.

export function connectPhone(win = window) {
  const native = win.XOPhone;
  if (!native) return null;
  const ask = (reply) => {
    const { error, value } = JSON.parse(reply);
    if (error) throw new Error(error);
    return value;
  };
  return {
    act: (what, details) => ask(native.act(what, JSON.stringify(details))),
    apps: () => ask(native.apps()),
    upcoming: () => ask(native.upcoming()),
    cancel: (id) => ask(native.cancel(id)),
    listen: () => ask(native.listen()),
    openAppSettings: () => ask(native.openAppSettings()),
    ready: () => ask(native.ready()),
    on: (handler) => win.addEventListener('xophone', (e) => handler(e.detail)),
  };
}
