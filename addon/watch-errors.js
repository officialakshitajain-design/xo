// Only during a website test, and only on the site being tested: notes the page's own errors.
(() => {
  const errors = [];
  Object.defineProperty(window, '__xoErrors', { value: errors });
  const add = (text) => { if (errors.length < 20) errors.push(String(text).slice(0, 200)); };
  addEventListener('error', (e) => add(e.message || (e.target?.src || e.target?.href ? `Could not load ${e.target.src || e.target.href}` : 'Unknown error')), true);
  addEventListener('unhandledrejection', (e) => add(e.reason?.message || e.reason));
})();
