// Runs inside a page XO was allowed on, in the add-on's own space, away from the page's scripts.
// It reads what is visible and presses or fills one thing at a time. It decides nothing.
(() => {
  if (globalThis.xoHands) return;
  const refs = new Map();
  let next = 1;
  const tidy = (s, max = 100) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

  const SECRET = /pass(word|code|phrase)?|\bpwd\b|\botp\b|one.?time|verification.?code|security.?code|\bcvv|\bcvc|card.?(number|no\b)|cardnumber|\bpin\b|\bmpin\b|upi|aadhaar|account.?number|\bssn\b|secret|api.?key/i;
  const CARD = /\bcvv|\bcvc|card.?(number|no\b)|cardnumber|upi.?(id|pin)|expiry/i;
  const named = (node) => [node.name, node.id, node.autocomplete, node.placeholder, node.getAttribute?.('aria-label'), node.labels?.[0]?.innerText].join(' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  const isSecret = (node) => ['password', 'file', 'hidden'].includes(node.type) || /^(cc-|one-time-code|current-password|new-password)/.test(node.autocomplete || '') || SECRET.test(named(node));

  function* everything(root) {
    for (const node of root.querySelectorAll('*')) {
      yield node;
      if (node.shadowRoot) yield* everything(node.shadowRoot);
    }
  }
  const visible = (node) => {
    if (node.checkVisibility && !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = node.getBoundingClientRect();
    return box.width > 1 && box.height > 1;
  };
  const isField = (n) => n.matches('textarea, select, input:not([type=button], [type=submit], [type=reset], [type=image], [type=hidden])') || n.isContentEditable && !n.parentElement?.isContentEditable;
  const isTick = (n) => n.matches('input[type=checkbox], input[type=radio]');
  const isPress = (n) => n.matches('a[href], button, summary, input[type=button], input[type=submit], input[type=reset], input[type=image], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [onclick]');

  // A label's own words, without the choices of a list that sits inside it.
  const labelWords = (n) => {
    const label = n.labels?.[0];
    if (!label) return '';
    if (!label.querySelector('select, textarea')) return label.innerText;
    const copy = label.cloneNode(true);
    copy.querySelectorAll('select, textarea, script, style').forEach((x) => x.remove());
    return copy.textContent;
  };
  function labelOf(n) {
    const by = n.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => n.getRootNode().getElementById?.(id)?.innerText).filter(Boolean).join(' ');
    if (isField(n)) return tidy(labelWords(n) || by || n.getAttribute('aria-label') || n.placeholder || n.title || n.name || n.id);
    // The words on screen come first, because a hidden name could say something else.
    return tidy(n.innerText || by || n.getAttribute('aria-label') || (n.matches('input') && n.value) || n.title || n.querySelector('img[alt]')?.alt);
  }
  const kindOf = (n) => (isTick(n) ? 'tick' : n.matches('select') ? 'list' : isField(n) ? 'box' : n.matches('a[href]') ? 'link' : 'button');
  const refOf = (n) => { for (const [k, v] of refs) if (v === n) return k; refs.set(next, n); return next++; };

  const cardPage = () => [...everything(document)].some((n) => (n.matches('input') && (/^cc-/.test(n.autocomplete) || CARD.test(named(n))) && visible(n))
    || (n.matches('iframe') && /stripe|razorpay|paypal|payu|billdesk|cashfree|checkout|braintree|adyen/i.test(n.src) && visible(n) && n.getBoundingClientRect().height > 30));

  function look() {
    for (const [k, v] of refs) if (!v.isConnected) refs.delete(k);
    const items = [];
    const main = document.querySelector('main, article, [role=main]');
    let more = 0;
    for (const n of everything(document)) {
      if (!(isField(n) || isPress(n)) || !visible(n)) continue;
      if (n.parentElement?.closest('a[href], button') && !isField(n)) continue;
      if (items.length >= 200) { more += 1; continue; }
      const secret = isField(n) && isSecret(n);
      items.push({ ref: refOf(n), kind: kindOf(n), label: labelOf(n),
        ...(secret ? { secret } : isTick(n) ? { ticked: n.checked } : n.matches('select') ? { value: tidy(n.selectedOptions[0]?.text), options: [...n.options].slice(0, 40).map((o) => tidy(o.text, 60)) } : isField(n) && { value: tidy(n.value ?? n.innerText, 200) }) });
    }
    const whole = document.body?.innerText || '';
    const inside = main?.innerText || '';
    const text = (inside.length > 200 ? inside : whole).replace(/[ \t\u200b-\u200f\u202a-\u202e\u2060-\u206f]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
    return { url: location.href, title: tidy(document.title, 200), text: text.slice(0, 12000), cut: text.length > 12000, items, more, card: cardPage(), signIn: [...document.querySelectorAll('input[type=password]')].some(visible) };
  }

  function get(ref) {
    const node = refs.get(ref);
    if (!node?.isConnected) throw new Error('That part of the page is gone. The page changed.');
    return node;
  }

  function facts(ref) {
    const n = get(ref);
    const field = isField(n);
    const form = n.form || n.closest('form');
    const fields = form ? [...form.elements].filter((f) => f.matches('input, textarea, select') && !['hidden', 'submit', 'button', 'reset', 'image'].includes(f.type) && visible(f)) : [];
    const words = fields.filter((f) => !isTick(f) && !f.matches('select'));
    const link = n.matches('a[href]') && /^https?:$/.test(n.protocol) && !n.matches('[role=button], [onclick]') && n.getAttribute('href') !== '#';
    const submits = (n.matches('button, input') && ['submit', 'image'].includes(n.type) && Boolean(form)) || (field && Boolean(form));
    const to = submits && form?.action ? new URL(n.formAction && n.hasAttribute('formaction') ? n.formAction : form.getAttribute('action') || location.href, location.href).host : '';
    const site = (host) => host.replace(/^www\./, '');
    // A search box that sends its words to another site is not treated as an ordinary search.
    const search = (!to || site(to) === site(location.host)) && (submits || (field && !form)) && words.length <= 1 && Boolean((words[0] || (field && n))?.matches('[type=search], [role=searchbox], [name=q], [name=query], [name=search], [name=search_query], [name=s], [name=k]')) && form?.method !== 'post';
    const f = {
      label: labelOf(n), kind: kindOf(n), secret: field && isSecret(n), disabled: Boolean(n.disabled || n.readOnly || n.getAttribute('aria-disabled') === 'true'),
      signIn: fields.some((x) => x.type === 'password') || (submits && fields.some(isSecret)),
      link, href: link ? n.href : '', path: link ? n.pathname + n.search : '', blank: link && n.target && n.target !== '_self', download: link && n.hasAttribute('download'),
      opens: n.matches('summary, [role=tab]') || n.hasAttribute('aria-expanded') || n.hasAttribute('aria-haspopup') || (isTick(n) && Boolean(form?.querySelector('[type=submit], button:not([type=button])'))),
      submit: submits, search,
      sends: submits && !search ? fields.filter((x) => !isSecret(x)).map((x) => `${labelOf(x) || 'Unnamed box'}: ${isTick(x) ? (x.checked ? 'yes' : 'no') : tidy(x.matches('select') ? x.selectedOptions[0]?.text : x.value, 300) || '(empty)'}`) : [],
      to,
    };
    return { ...f, print: JSON.stringify(f) };
  }

  function change(n, value) {
    if (n.isContentEditable) {
      n.focus();
      getSelection().selectAllChildren(n);
      document.execCommand('insertText', false, value);
      return;
    }
    // Sites built with React and similar notice a change only through the original setter.
    const proto = n.matches('textarea') ? HTMLTextAreaElement : n.matches('select') ? HTMLSelectElement : HTMLInputElement;
    n.focus();
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(n, value);
    n.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    n.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function act(what, ref, value, print) {
    const now = facts(ref);
    // The page may have changed between the question and the answer.
    if (now.print !== print) throw new Error('The page changed while XO was working, so XO stopped before pressing anything.');
    const n = get(ref);
    n.scrollIntoView({ block: 'center' });
    if (what === 'type') {
      if (!isField(n) || isTick(n) || n.matches('select')) throw new Error(`"${now.label}" is not a box to type in.`);
      change(n, value);
    } else if (what === 'choose') {
      const want = value.toLowerCase();
      const options = [...(n.options || [])];
      const pick = options.find((o) => tidy(o.text).toLowerCase() === want) || options.find((o) => tidy(o.text).toLowerCase().includes(want));
      if (!pick) throw new Error(`"${now.label}" has no choice called "${value}".`);
      change(n, pick.value);
    } else if (what === 'enter') {
      n.focus();
      const keys = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true, cancelable: true };
      const unhandled = n.dispatchEvent(new KeyboardEvent('keydown', keys));
      n.dispatchEvent(new KeyboardEvent('keyup', keys));
      if (unhandled && n.form) n.form.requestSubmit();
    } else n.click();
    return true;
  }

  const scroll = (down) => { scrollBy(0, (down ? 1 : -1) * innerHeight * 0.85); return true; };

  // The sign that XO is working. Page scripts cannot reach inside it.
  let sign = null;
  function mark(on) {
    sign?.remove();
    sign = null;
    if (!on) return;
    sign = document.createElement('div');
    const inside = sign.attachShadow({ mode: 'closed' });
    const css = new CSSStyleSheet();
    css.replaceSync(':host{all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;box-shadow:inset 0 0 0 5px #f2a93b!important;display:block!important}div{position:absolute;top:12px;left:50%;transform:translateX(-50%);display:flex;gap:12px;align-items:center;background:#17202a;color:#fff;font:600 15px system-ui,sans-serif;padding:8px 8px 8px 16px;border-radius:12px;pointer-events:auto;box-shadow:0 4px 18px #0006}button{font:inherit;min-height:40px;padding:0 18px;border:0;border-radius:8px;background:#f2a93b;color:#17202a;cursor:pointer}');
    inside.adoptedStyleSheets = [css];
    const bar = document.createElement('div');
    const stop = document.createElement('button');
    bar.setAttribute('role', 'status');
    stop.textContent = 'Stop';
    stop.addEventListener('click', () => { chrome.runtime.sendMessage({ stop: true }); });
    bar.append('XO is working here', stop);
    inside.append(bar);
    document.documentElement.append(sign);
  }

  // Basic checks for a website test.
  function audit() {
    const all = [...everything(document)];
    const nav = performance.getEntriesByType('navigation')[0];
    const pictures = all.filter((n) => n.matches('img'));
    const links = [...new Map(all.filter((n) => n.matches('a[href]') && visible(n) && /^https?:$/.test(n.protocol)).map((n) => [n.href.split('#')[0], labelOf(n)])).entries()].map(([href, label]) => ({ href, label }));
    return {
      url: location.href, title: tidy(document.title, 200), status: nav?.responseStatus || 0, seconds: nav?.loadEventEnd ? nav.loadEventEnd / 1000 : 0,
      description: Boolean(document.querySelector('meta[name=description][content]')), heading: Boolean(document.querySelector('h1')),
      phone: Boolean(document.querySelector('meta[name=viewport]')), language: Boolean(document.documentElement.lang),
      brokenPictures: pictures.filter((n) => n.complete && !n.naturalWidth && n.currentSrc).map((n) => tidy(n.currentSrc.split('/').pop(), 80)).slice(0, 10),
      noAlt: pictures.filter((n) => !n.hasAttribute('alt') && visible(n)).length,
      noLabel: all.filter((n) => isField(n) && visible(n) && !(n.labels?.length || n.getAttribute('aria-label') || n.getAttribute('aria-labelledby') || n.title)).length,
      noName: all.filter((n) => n.matches('a[href], button') && visible(n) && !labelOf(n)).length,
      buttons: all.filter((n) => isPress(n) && !n.matches('a[href]') && visible(n)).length,
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth > 2, empty: (document.body?.innerText || '').trim().length < 20, links,
    };
  }

  globalThis.xoHands = { look, facts, act, scroll, mark, audit };
})();
