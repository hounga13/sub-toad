/**
 * 구독 두꺼비 실시간 방문자 카운터 (Cloudflare Workers + KV 무료 옵션)
 * - GET  /stats : 증가 없이 오늘(KST)·누적 방문자 수 조회
 * - POST /hit   : 오늘(KST)·누적 방문자 수 1 증가 후 반환
 */
const ALLOWED_ORIGINS = new Set([
  'https://gudoktip.com',
  'https://www.gudoktip.com',
  'http://localhost:3000',
]);

function getKstDateKey(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://gudoktip.com';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

export default {
  async fetch(request, env) {
    const headers = {
      ...corsHeaders(request),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    const todayKey = `daily:${getKstDateKey()}`;
    const totalKey = 'total';

    if (request.method === 'POST' && url.pathname === '/hit') {
      const [rawToday, rawTotal] = await Promise.all([
        env.VISITOR_KV.get(todayKey),
        env.VISITOR_KV.get(totalKey),
      ]);
      const today = (Number(rawToday) || 0) + 1;
      const total = (Number(rawTotal) || 0) + 1;

      await Promise.all([
        env.VISITOR_KV.put(todayKey, String(today)),
        env.VISITOR_KV.put(totalKey, String(total)),
      ]);

      return new Response(
        JSON.stringify({ today, total, date: getKstDateKey() }),
        { status: 200, headers },
      );
    }

    if (request.method === 'GET' && url.pathname === '/stats') {
      const [rawToday, rawTotal] = await Promise.all([
        env.VISITOR_KV.get(todayKey),
        env.VISITOR_KV.get(totalKey),
      ]);
      return new Response(
        JSON.stringify({
          today: Number(rawToday) || 0,
          total: Number(rawTotal) || 0,
          date: getKstDateKey(),
        }),
        { status: 200, headers },
      );
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers,
    });
  },
};
