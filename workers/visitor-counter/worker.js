/**
 * 구독 두꺼비 실시간 방문자 · 좋아요 · 공유 · 유입 통합 카운터 (Cloudflare Workers + KV)
 * - GET  /stats              : 증가 없이 오늘(KST)·누적 방문자 수 조회
 * - POST /hit                : 오늘(KST)·누적 방문자 수 1 증가 후 반환
 * - GET  /engagement/summary : 전체 좋아요·공유·유입 통계 조회
 * - POST /engagement/like    : { itemId, delta: 1 | -1 } 좋아요 반영
 * - POST /engagement/share   : { itemId, channel } 공유 횟수 반영
 * - POST /engagement/referral: { itemId, channel } 공유 링크 유입 횟수 반영
 */
const ALLOWED_ORIGINS = new Set([
  'https://gudoktip.com',
  'https://www.gudoktip.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const ENGAGEMENT_KEY = 'engagement:v1';
const ITEM_ID_REGEX = /^[a-z0-9:_-]{2,80}$/i;
const VALID_CHANNELS = new Set([
  'native',
  'kakao',
  'x',
  'threads',
  'band',
  'copy',
]);

function getKstDateKey(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function emptyChannels() {
  return {
    native: 0,
    kakao: 0,
    x: 0,
    threads: 0,
    band: 0,
    copy: 0,
  };
}

function emptySummary() {
  return {
    items: {},
    channels: emptyChannels(),
    referralChannels: emptyChannels(),
    updatedAt: new Date().toISOString(),
  };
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

async function readSummary(env) {
  const raw = await env.VISITOR_KV.get(ENGAGEMENT_KEY);
  if (!raw) return emptySummary();
  try {
    const parsed = JSON.parse(raw);
    return {
      items: parsed && typeof parsed.items === 'object' ? parsed.items : {},
      channels: { ...emptyChannels(), ...(parsed?.channels || {}) },
      referralChannels: {
        ...emptyChannels(),
        ...(parsed?.referralChannels || {}),
      },
      updatedAt:
        typeof parsed?.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return emptySummary();
  }
}

async function writeSummary(env, summary) {
  summary.updatedAt = new Date().toISOString();
  await env.VISITOR_KV.put(ENGAGEMENT_KEY, JSON.stringify(summary));
}

function ensureItem(summary, itemId) {
  if (!summary.items[itemId]) {
    summary.items[itemId] = { likes: 0, shares: 0, referrals: 0 };
  }
  return summary.items[itemId];
}

export default {
  async fetch(request, env) {
    const headers = {
      ...corsHeaders(request),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    };

    const respond = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers });

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    const todayKey = `daily:${getKstDateKey()}`;
    const totalKey = 'total';

    // 방문자 카운터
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

      return respond({ today, total, date: getKstDateKey() });
    }

    if (request.method === 'GET' && url.pathname === '/stats') {
      const [rawToday, rawTotal] = await Promise.all([
        env.VISITOR_KV.get(todayKey),
        env.VISITOR_KV.get(totalKey),
      ]);
      return respond({
        today: Number(rawToday) || 0,
        total: Number(rawTotal) || 0,
        date: getKstDateKey(),
      });
    }

    // 좋아요 · 공유 · 유입 통계 조회
    if (request.method === 'GET' && url.pathname === '/engagement/summary') {
      const summary = await readSummary(env);
      return respond(summary);
    }

    // 좋아요 반영
    if (request.method === 'POST' && url.pathname === '/engagement/like') {
      let body;
      try {
        body = await request.json();
      } catch {
        return respond({ error: 'Invalid JSON' }, 400);
      }

      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
      const delta = body?.delta === -1 ? -1 : body?.delta === 1 ? 1 : 0;
      if (!ITEM_ID_REGEX.test(itemId) || delta === 0) {
        return respond({ error: 'Invalid itemId or delta' }, 400);
      }

      const summary = await readSummary(env);
      const item = ensureItem(summary, itemId);
      item.likes = Math.max(0, (Number(item.likes) || 0) + delta);
      await writeSummary(env, summary);

      return respond({ itemId, likes: item.likes, summary });
    }

    // 공유 횟수 반영
    if (request.method === 'POST' && url.pathname === '/engagement/share') {
      let body;
      try {
        body = await request.json();
      } catch {
        return respond({ error: 'Invalid JSON' }, 400);
      }

      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
      const channel =
        typeof body?.channel === 'string' ? body.channel.trim() : '';
      if (!ITEM_ID_REGEX.test(itemId) || !VALID_CHANNELS.has(channel)) {
        return respond({ error: 'Invalid itemId or channel' }, 400);
      }

      const summary = await readSummary(env);
      const item = ensureItem(summary, itemId);
      item.shares = (Number(item.shares) || 0) + 1;
      summary.channels[channel] = (Number(summary.channels[channel]) || 0) + 1;
      await writeSummary(env, summary);

      return respond({ itemId, shares: item.shares, summary });
    }

    // 공유 링크 유입 반영
    if (request.method === 'POST' && url.pathname === '/engagement/referral') {
      let body;
      try {
        body = await request.json();
      } catch {
        return respond({ error: 'Invalid JSON' }, 400);
      }

      const itemId = typeof body?.itemId === 'string' ? body.itemId.trim() : '';
      const channel =
        typeof body?.channel === 'string' ? body.channel.trim() : '';
      if (!ITEM_ID_REGEX.test(itemId) || !VALID_CHANNELS.has(channel)) {
        return respond({ error: 'Invalid itemId or channel' }, 400);
      }

      const summary = await readSummary(env);
      const item = ensureItem(summary, itemId);
      item.referrals = (Number(item.referrals) || 0) + 1;
      summary.referralChannels[channel] =
        (Number(summary.referralChannels[channel]) || 0) + 1;
      await writeSummary(env, summary);

      return respond({ itemId, referrals: item.referrals, summary });
    }

    return respond({ error: 'Not Found' }, 404);
  },
};
