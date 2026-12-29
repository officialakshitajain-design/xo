// Keeps the app on the device, so it opens with no internet.
// It only stores XO's own files. Requests to other sites pass through untouched.

const VERSION = 'xo-32';
const FILES = ['./', './styles.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png',
  './ui/main.js', './ui/writer.js', './core/writer.js', './core/writer-words.js', './preview.html', './core/prototype.js', './core/prototype-kinds.js', './core/emoji.js', './core/logo.js', './adapters/logo.js', './core/game-engine.js', './core/game-ideas.js', './core/page-parts.js', './core/prototype-games.js', './core/prototype-tools.js', './adapters/prototype-code.js', './adapters/preview.js', './vendor/acorn.js', './ui/prototypes.js', './ui/dom.js', './ui/browse.js', './ui/card.js', './ui/studio.js', './ui/colour.js',
  './core/actions.js', './core/agent.js', './core/browse.js', './core/apps.js', './core/calendar.js', './core/commands.js', './core/gate.js', './core/german.js', './core/hindi.js', './core/intent.js', './core/smalltalk.js', './core/smalltalk-languages.js', './core/tiny.js', './core/tiny-weights.js', './core/when.js', './core/when-words.js', './core/answers.js', './core/lookup.js', './core/skills.js', './core/site.js', './core/audit.js', './adapters/site.js', './adapters/speed.js', './ui/site.js', './ui/skills.js', './core/version.js', './core/look.js', './core/captions.js', './core/timeline.js', './core/mix.js', './core/lessons.js', './core/studio.js', './core/teach.js', './core/teach-lessons.js', './core/teach-maths.js', './core/teach-more-maths.js', './core/maths.js', './core/maths-exact.js', './core/maths-read.js', './core/maths-solve.js', './core/maths-calculus.js', './core/maths-lists.js', './core/maths-formulas.js', './core/maths-shapes.js', './core/maths-words.js', './core/maths-words-net.js', './core/maths-words-weights.js', './core/areas.js', './core/bulletins.js', './core/warnings.js', './adapters/bulletins.js', './ui/alerts.js', './core/paper.js', './ui/paper.js', './watcher.txt', './adapters/lookup.js',
  './core/everyday.js', './core/observe.js', './core/deduce.js', './core/names.js', './adapters/contacts.js', './ui/notes.js', './core/connector-actions.js', './core/connector-agent.js', './core/connector-commands.js', './core/connectors.js', './core/mail.js', './adapters/connectors.js',
  './adapters/google.js', './adapters/google-calendar.js', './adapters/google-mail.js', './ui/connectors.js',
  './core/plan-words.js', './core/plan-agent.js', './core/planner.js', './ui/planner.js',
  './core/posts.js', './core/ads.js', './core/meta-actions.js', './adapters/meta.js', './adapters/poster.js', './ui/poster.js', './poster.txt', './poster-manifest.txt', './ui/meta.js', './ui/posts.js',
  './adapters/brain-device.js', './adapters/brain-gemini.js', './adapters/brain-ollama.js', './adapters/browser.js', './adapters/lines.js',
  './adapters/phone.js', './adapters/platform.js', './adapters/runner-phone.js', './adapters/runner.js', './adapters/store.js', './adapters/video.js', './adapters/photo.js', './adapters/grade.js', './adapters/scratch.js',
  './core/design.js', './core/design-layouts.js', './core/design-review.js', './core/design-shapes.js', './core/design-styles.js', './core/design-type.js', './core/design-words.js', './core/picture.js', './core/loudness.js', './core/video-look.js', './core/video-findings.js', './core/video-opinion.js', './adapters/video-read.js', './ui/video-check.js', './adapters/graphic.js', './ui/design.js',
  './fonts/poster.woff2', './fonts/wide.woff2', './fonts/text.woff2', './fonts/strong.woff2', './fonts/serif.woff2', './fonts/serif-hindi.woff2', './fonts/festive.woff2',
  './core/profile.js', './ui/profile.js', './adapters/read-words.js',
  './core/create-words.js', './core/voice-words.js', './core/voices.js', './core/spoken.js', './core/hinglish.js', './core/hinglish-words.js', './core/narration.js', './adapters/voice.js', './adapters/voice-worker.js', './adapters/sound-file.js', './core/scene.js', './core/things.js', './core/story.js', './core/tune.js', './core/hand.js', './core/article.js', './adapters/scene.js', './adapters/film.js', './adapters/hand.js', './ui/create.js', './vendor/art.js', './fonts/hand.woff2', './fonts/hand-round.woff2', './fonts/hand-hindi.woff2',
  './core/book.js', './core/book-text.js', './core/book-search.js', './core/book-study.js', './core/book-words.js', './adapters/book-read.js', './adapters/book-store.js', './core/meaning.js', './adapters/meaning.js', './adapters/second-look.js', './ui/books.js',
  './vendor/mediabunny.js', './vendor/wllama.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(async (names) => {
      const old = names.filter((n) => n.startsWith('xo-') && n !== VERSION);
      await Promise.all(old.map((n) => caches.delete(n)));
      await self.clients.claim();
      // Versions before 5 cannot reload themselves, so an open page would stay old.
      if (!old.some((n) => ['xo-1', 'xo-2', 'xo-3', 'xo-4'].includes(n))) return;
      for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate?.(page.url).catch(() => {});
    }));
});

// These two headers let the on-device model use more than one processor core.
function isolated(response) {
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

async function answer(request) {
  const cache = await caches.open(VERSION);
  // Any address opens XO, except the holder of the closed frame for prototypes.
  const key = request.mode === 'navigate' && !new URL(request.url).pathname.endsWith('/preview.html') ? './' : request;
  const saved = await cache.match(key, { ignoreSearch: true });
  if (saved) return isolated(saved);
  const fresh = await fetch(request);
  if (fresh.ok && fresh.status === 200) await cache.put(key, fresh.clone());
  return isolated(fresh);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/voice/')) return; // kept by adapters/voice.js, once, and not again for every version
  event.respondWith(answer(event.request));
});
