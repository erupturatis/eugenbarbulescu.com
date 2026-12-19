import { dashboard, clickLabels } from './analytics.js';
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/analytics' || url.pathname === '/analytics/') return dashboard(request, env, url);
    if (url.pathname !== '/api/count') return env.ASSETS.fetch(request);
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin ||
        request.headers.get('Sec-Fetch-Site') === 'cross-site') return new Response(null, {status: 403});
    const {searchParams: params} = url;
    const source = params.get('source');
    const page = params.get('page');
    const event = params.get('event');
    if (!['direct','internal','other','x','youtube','linkedin','github','reddit','hn','google'].includes(source) ||
        !['home','about','work','playground','article','project'].includes(page) ||
        ((event !== 'view' && !Object.hasOwn(clickLabels, event)) &&
         !(page === 'playground' && ['interact','copy'].includes(event)))) return new Response(null, {status: 400});
    await env.COUNTS.prepare(`
      INSERT INTO daily (day, source, page, event, total) VALUES (date('now'), ?, ?, ?, 1)
      ON CONFLICT(day, source, page, event) DO UPDATE SET total=total+1
    `).bind(source, page, event).run();
    return new Response(null, {status: 204});
  }
};
