const FRONTEND_ORIGIN = "https://notgrafensky.github.io";
const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const GAMES_URL = "https://api.igdb.com/v4/games";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const SEARCH_TTL = 3600;
const IMAGE_TTL = 86400;

class PublicError extends Error {
  constructor(status, code, message, retryAfter) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers
    }
  });
}

function allowedOrigin(env) {
  const value = String(env.ALLOWED_ORIGIN || FRONTEND_ORIGIN).trim();
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
        url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
    return url.origin;
  } catch {
    throw new PublicError(503, "CONFIGURATION_ERROR", "Проверьте ALLOWED_ORIGIN: нужен origin без пути к сайту.");
  }
}

function withCors(response, origin) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Vary", "Origin");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(response.body, { status: response.status, headers });
}

async function readImage(response) {
  const declared = Number(response.headers.get("Content-Length"));
  if (declared > MAX_IMAGE_BYTES) {
    await response.body?.cancel();
    throw new PublicError(413, "COVER_TOO_LARGE", "Обложка слишком большая. Загрузите другую вручную.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new PublicError(502, "INVALID_COVER", "Не удалось прочитать обложку.");
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_IMAGE_BYTES) {
        await reader.cancel();
        throw new PublicError(413, "COVER_TOO_LARGE", "Обложка слишком большая. Загрузите другую вручную.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!length) throw new PublicError(502, "INVALID_COVER", "Обложка оказалась пустой.");
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

// Dependencies are injectable so tests never call Twitch or consume IGDB quota.
export function createWorker({
  fetcher = (...args) => fetch(...args),
  clock = () => Date.now(),
  cacheProvider = () => globalThis.caches?.default
} = {}) {
  let token = null;
  let pendingToken = null;
  let igdbCalls = [];
  const visitors = new Map();

  async function providerFetch(url, options, code, message) {
    try {
      return await fetcher(url, {
        ...options,
        signal: AbortSignal.timeout(10_000),
        // Compatible with Workers without the fetch_redirect_error flag.
        // Redirect responses are rejected by each caller's response.ok check.
        redirect: "manual"
      });
    } catch {
      throw new PublicError(502, code, message);
    }
  }

  async function providerJson(response, code, message) {
    try { return await response.json(); }
    catch { throw new PublicError(502, code, message); }
  }

  function limitVisitor(request) {
    const now = clock();
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    let visitor = visitors.get(ip);
    if (!visitor || visitor.until <= now) visitor = { count: 0, until: now + 60_000 };
    if (visitors.size >= 2000 && !visitors.has(ip)) {
      for (const [key, value] of visitors) if (value.until <= now) visitors.delete(key);
      if (visitors.size >= 2000) visitors.delete(visitors.keys().next().value);
    }
    visitor.count++;
    visitors.set(ip, visitor);
    if (visitor.count > 90) {
      throw new PublicError(429, "RATE_LIMITED", "Слишком много запросов. Попробуйте чуть позже.",
        Math.max(1, Math.ceil((visitor.until - now) / 1000)));
    }
  }

  async function cached(key) {
    try { return await cacheProvider()?.match(key); }
    catch { return undefined; }
  }

  async function remember(key, response, context) {
    try {
      const cache = cacheProvider();
      if (!cache) return;
      const operation = cache.put(key, response.clone()).catch(() => {});
      if (context?.waitUntil) context.waitUntil(operation);
      else await operation;
    } catch { /* Cache failures must not break search or downloads. */ }
  }

  async function getToken(env, rejectedToken) {
    if (rejectedToken && token?.value === rejectedToken) token = null;
    if (token && token.expires > clock()) return token.value;
    if (pendingToken) return pendingToken;
    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
      throw new PublicError(503, "CONFIGURATION_ERROR", "В настройках Worker не заданы секреты Twitch.");
    }
    pendingToken = (async () => {
      const response = await providerFetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.TWITCH_CLIENT_ID,
          client_secret: env.TWITCH_CLIENT_SECRET,
          grant_type: "client_credentials"
        }).toString()
      }, "TWITCH_CONNECTION_ERROR", "Не удалось выполнить запрос к Twitch.");
      if (!response.ok) throw new PublicError(502, "CATALOG_AUTH_ERROR", "Не удалось авторизоваться в каталоге игр.");
      const data = await providerJson(response, "TWITCH_RESPONSE_ERROR", "Twitch вернул ответ не в формате JSON.");
      if (typeof data.access_token !== "string" || !data.access_token ||
          !Number.isFinite(data.expires_in) || data.expires_in <= 60) {
        throw new PublicError(502, "CATALOG_AUTH_ERROR", "Каталог вернул некорректный ответ авторизации.");
      }
      token = { value: data.access_token, expires: clock() + (data.expires_in - 60) * 1000 };
      return token.value;
    })();
    try { return await pendingToken; }
    finally { pendingToken = null; }
  }

  async function queryGames(env, body, accessToken) {
    const now = clock();
    igdbCalls = igdbCalls.filter(time => now - time < 1000);
    if (igdbCalls.length >= 4) {
      throw new PublicError(429, "CATALOG_BUSY", "Каталог занят. Повторите поиск через секунду.", 1);
    }
    igdbCalls.push(now);
    return providerFetch(GAMES_URL, {
      method: "POST",
      headers: {
        "Client-ID": env.TWITCH_CLIENT_ID,
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "Content-Type": "text/plain"
      },
      body
    }, "IGDB_CONNECTION_ERROR", "Не удалось выполнить запрос к IGDB.");
  }

  async function search(request, env, context, url) {
    const query = (url.searchParams.get("q") || "").normalize("NFC").trim().replace(/\s+/g, " ");
    const length = Array.from(query).length;
    if (length < 2 || length > 80 || /[\u0000-\u001f\u007f]/.test(query)) {
      throw new PublicError(400, "INVALID_QUERY", "Введите название игры: от 2 до 80 символов.");
    }
    limitVisitor(request);
    const cacheKey = new URL("/_cache/search", url.origin);
    cacheKey.searchParams.set("v", "1");
    cacheKey.searchParams.set("q", query.toLowerCase());
    const hit = await cached(cacheKey.href);
    if (hit) return hit;

    // JSON string escaping prevents the input from becoming APICalypse syntax.
    const body = `search ${JSON.stringify(query)}; fields id,name,slug,first_release_date,cover.image_id,platforms.name; where version_parent = null; limit 8;`;
    let accessToken = await getToken(env);
    let response = await queryGames(env, body, accessToken);
    if (response.status === 401) {
      accessToken = await getToken(env, accessToken);
      response = await queryGames(env, body, accessToken);
    }
    if (response.status === 429) {
      throw new PublicError(429, "CATALOG_BUSY", "Каталог временно ограничил запросы. Попробуйте позже.", 2);
    }
    if (!response.ok) throw new PublicError(502, "CATALOG_ERROR", "Поиск игр временно недоступен.");
    const data = await providerJson(response, "IGDB_RESPONSE_ERROR", "IGDB вернул ответ не в формате JSON.");
    if (!Array.isArray(data)) throw new PublicError(502, "CATALOG_ERROR", "Каталог вернул некорректные данные.");
    const games = data.slice(0, 8).filter(game =>
      Number.isSafeInteger(game.id) && game.id > 0 && typeof game.name === "string"
    ).map(game => {
      const coverId = /^[a-zA-Z0-9_-]{1,80}$/.test(game.cover?.image_id || "") ? game.cover.image_id : null;
      const year = Number.isFinite(game.first_release_date)
        ? new Date(game.first_release_date * 1000).getUTCFullYear() : null;
      return {
        id: game.id,
        name: game.name.slice(0, 200),
        year: Number.isFinite(year) ? year : null,
        platforms: Array.isArray(game.platforms)
          ? game.platforms.map(platform => platform.name).filter(name => typeof name === "string").slice(0, 12) : [],
        coverId,
        coverUrl: coverId ? new URL(`/cover/${coverId}`, url.origin).href : null,
        sourceUrl: typeof game.slug === "string" && /^[a-z0-9-]+$/.test(game.slug)
          ? `https://www.igdb.com/games/${game.slug}` : "https://www.igdb.com/"
      };
    });
    const result = json({ games, source: "IGDB" }, 200, { "Cache-Control": `public, max-age=${SEARCH_TTL}` });
    await remember(cacheKey.href, result, context);
    return result;
  }

  async function cover(request, context, url) {
    const imageId = url.pathname.slice("/cover/".length);
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(imageId)) {
      throw new PublicError(400, "INVALID_COVER_ID", "Некорректный идентификатор обложки.");
    }
    limitVisitor(request);
    const cacheKey = new URL(`/cover/${imageId}`, url.origin).href;
    const hit = await cached(cacheKey);
    if (hit) return hit;
    // Never accept caller-supplied URLs: only this fixed IGDB image host is reachable.
    const response = await fetcher(`https://images.igdb.com/igdb/image/upload/t_original/${imageId}.jpg`, {
      headers: { Accept: "image/jpeg,image/png,image/webp" },
      signal: AbortSignal.timeout(10_000),
      redirect: "manual"
    });
    if (response.status === 404) throw new PublicError(404, "COVER_NOT_FOUND", "Обложка не найдена. Загрузите свою.");
    if (!response.ok) throw new PublicError(502, "COVER_ERROR", "Не удалось загрузить обложку.");
    const type = (response.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!["image/jpeg", "image/png", "image/webp"].includes(type)) {
      await response.body?.cancel();
      throw new PublicError(502, "INVALID_COVER", "Источник вернул неподдерживаемый формат обложки.");
    }
    const bytes = await readImage(response);
    const result = new Response(bytes, {
      headers: {
        "Content-Type": type,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": `public, max-age=${IMAGE_TTL}`,
        "X-Content-Type-Options": "nosniff"
      }
    });
    await remember(cacheKey, result, context);
    return result;
  }

  return {
    async fetch(request, env = {}, context) {
      let origin = FRONTEND_ORIGIN;
      try {
        origin = allowedOrigin(env);
        const callerOrigin = request.headers.get("Origin");
        if (callerOrigin && callerOrigin !== origin) {
          return json({ error: { code: "ORIGIN_DENIED", message: "Этот origin не разрешён." } }, 403);
        }
        if (request.method === "OPTIONS") {
          return withCors(new Response(null, {
            status: 204,
            headers: { "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Max-Age": "3600" }
          }), origin);
        }
        if (request.method !== "GET") {
          return withCors(json({ error: { code: "METHOD_NOT_ALLOWED", message: "Используйте GET." } }, 405, { Allow: "GET, OPTIONS" }), origin);
        }
        if (request.url.length > 2048) throw new PublicError(414, "URL_TOO_LONG", "Слишком длинный запрос.");
        const url = new URL(request.url);
        let response;
        if (url.pathname === "/" || url.pathname === "/health") {
          response = json({
            ok: true, service: "hypewave-games", version: 1,
            configured: Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET)
          });
        } else if (url.pathname === "/search") response = await search(request, env, context, url);
        else if (url.pathname.startsWith("/cover/")) response = await cover(request, context, url);
        else throw new PublicError(404, "NOT_FOUND", "Маршрут не найден.");
        return withCors(response, origin);
      } catch (issue) {
        const known = issue instanceof PublicError;
        const response = json({
          error: {
            code: known ? issue.code : "UPSTREAM_UNAVAILABLE",
            message: known ? issue.message : "Сервис временно недоступен. Попробуйте позже."
          }
        }, known ? issue.status : 502, known && issue.retryAfter ? { "Retry-After": String(issue.retryAfter) } : {});
        return withCors(response, origin);
      }
    }
  };
}

export default createWorker();
