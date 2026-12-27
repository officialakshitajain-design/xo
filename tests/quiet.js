// News and warnings are on from the start, so XO asks for them when it opens. Tests about other things
// get empty answers, and do not count those requests.
export const NEWS = /^https:\/\/(?:api\.gdeltproject\.org|india-disaster-alerts-api\.vercel\.app|earthquake\.usgs\.gov|en\.wikipedia\.org\/api)\//;
export const quiet = (context) => context.route(NEWS, (route) => route.fulfill({ json: { articles: [], alerts: [], features: [], selected: [] }, headers: { 'access-control-allow-origin': '*' } }));
