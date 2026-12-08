const MAX_BYTES = 2 * 1024 * 1024; // ~2MB

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
  "image/bmp": "bmp",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
};

function json(data: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function verifyToken(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

async function authorizeUpload(request: Request, env: Env): Promise<Response | null> {
  if (!env.UPLOAD_TOKEN) return null;

  const header = request.headers.get("Authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) {
    return json({ error: "Unauthorized" }, 401);
  }

  const ok = await verifyToken(match[1].trim(), env.UPLOAD_TOKEN);
  if (!ok) {
    return json({ error: "Unauthorized" }, 401);
  }

  return null;
}

function extensionFor(contentType: string): string {
  const base = contentType.split(";")[0].trim().toLowerCase();
  if (EXT_BY_TYPE[base]) return EXT_BY_TYPE[base];
  const subtype = base.split("/")[1] ?? "bin";
  return subtype.replace(/[^a-z0-9]+/gi, "").slice(0, 8) || "bin";
}

function publicUrl(env: Env, key: string): string {
  const base = env.PUBLIC_BASE_URL.replace(/\/$/, "");
  return `${base}/${key}`;
}

async function readUploadPayload(
  request: Request,
): Promise<{ body: ArrayBuffer; contentType: string } | { error: string; status: number }> {
  const contentTypeHeader = request.headers.get("Content-Type") ?? "";

  if (contentTypeHeader.toLowerCase().includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return { error: "Invalid multipart body", status: 400 };
    }

    const entry = form.get("file");
    // Workers FormData may type file parts as string; runtime yields File/Blob.
    const file = entry as unknown as Blob | string | null;
    if (file == null || typeof file === "string") {
      return { error: 'Missing multipart field "file"', status: 400 };
    }

    const contentType = (file.type || "application/octet-stream").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/")) {
      return { error: "Content-Type must start with image/", status: 415 };
    }

    if (file.size > MAX_BYTES) {
      return { error: "File exceeds 2MB limit", status: 413 };
    }

    return { body: await file.arrayBuffer(), contentType };
  }

  const contentType = contentTypeHeader.split(";")[0].trim().toLowerCase();
  if (!contentType.startsWith("image/")) {
    return { error: "Content-Type must start with image/", status: 415 };
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? "0");
  if (contentLength > MAX_BYTES) {
    return { error: "File exceeds 2MB limit", status: 413 };
  }

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BYTES) {
    return { error: "File exceeds 2MB limit", status: 413 };
  }
  if (body.byteLength === 0) {
    return { error: "Empty body", status: 400 };
  }

  return { body, contentType };
}

async function handleUpload(request: Request, env: Env): Promise<Response> {
  const authError = await authorizeUpload(request, env);
  if (authError) return authError;

  const payload = await readUploadPayload(request);
  if ("error" in payload) {
    return json({ error: payload.error }, payload.status);
  }

  const ext = extensionFor(payload.contentType);
  const key = `logos/${crypto.randomUUID()}.${ext}`;

  await env.LOGOS.put(key, payload.body, {
    httpMetadata: {
      contentType: payload.contentType,
    },
  });

  console.log(JSON.stringify({ message: "logo uploaded", key, bytes: payload.body.byteLength }));

  return json({ key, url: publicUrl(env, key) }, 201);
}

async function handleGetLogo(env: Env, keyParam: string): Promise<Response> {
  const objectKey = keyParam.startsWith("logos/")
    ? keyParam
    : `logos/${keyParam.replace(/^\/+/, "")}`;

  // Prevent path traversal outside logos/
  if (objectKey.includes("..") || !objectKey.startsWith("logos/")) {
    return json({ error: "Not found" }, 404);
  }

  const object = await env.LOGOS.get(objectKey);
  if (!object) {
    return json({ error: "Not found" }, 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/octet-stream");
  }
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }

  return new Response(object.body, { headers });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, "") || "/";

      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      if (request.method === "GET" && path === "/health") {
        return json({ ok: true });
      }

      if (request.method === "POST" && path === "/upload") {
        return handleUpload(request, env);
      }

      const logosMatch = /^\/logos\/(.+)$/.exec(path);
      if (request.method === "GET" && logosMatch) {
        return handleGetLogo(env, decodeURIComponent(logosMatch[1]));
      }

      return json({ error: "Not found" }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(JSON.stringify({ message: "unhandled error", error: message }));
      return json({ error: "Internal server error" }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
