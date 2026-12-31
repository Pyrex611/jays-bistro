import fs from "node:fs/promises";
import path from "node:path";

/**
 * Storage abstraction. One tiny interface, three drivers:
 *   s3     — production: Supabase Storage S3 (recommended) or AWS S3
 *            · data bucket is PRIVATE (menu, invoices, receipts, config)
 *            · S3_PUBLIC_BUCKET (optional) holds uploaded dish photos; defaults to S3_BUCKET for AWS single-bucket policies
 *   fs     — local development (.local-data/, git-ignored)
 *   memory — unit tests
 *
 * Interface: getJSON(key) · putJSON(key, obj) · remove(key) · list(prefix, max) · putBinary(key, buf, type) · publicUrl(key)
 */

const env = (k) => process.env[k]?.trim();

/** Resolved S3 configuration (exported for tests). Works for Supabase Storage S3 and AWS S3. */
export function s3Settings(source = process.env) {
  const val = (k) => source[k]?.trim();
  const bucket = val("S3_BUCKET") ?? "";
  const publicBucket = val("S3_PUBLIC_BUCKET") || bucket;
  const region = val("S3_REGION") || "eu-west-1";
  const endpoint = val("S3_ENDPOINT") || undefined;
  const forceFlag = val("S3_FORCE_PATH_STYLE");
  const forcePathStyle = endpoint ? forceFlag !== "0" : /^(1|true)$/i.test(forceFlag ?? "");
  return {
    bucket,
    publicBucket,
    region,
    endpoint,
    forcePathStyle,
    accessKeyId: val("S3_ACCESS_KEY_ID") ?? "",
    secretAccessKey: val("S3_SECRET_ACCESS_KEY") ?? "",
  };
}

/** Public URL for an uploaded image key: custom base, Supabase public bucket URL, generic endpoint, or AWS virtual-host URL. */
export function s3PublicUrl(key, source = process.env) {
  const custom = source.S3_PUBLIC_BASE_URL?.trim();
  if (custom) return `${custom.replace(/\/$/, "")}/${key}`;
  const { publicBucket, region, endpoint } = s3Settings(source);
  if (endpoint) {
    try {
      const host = new URL(endpoint).hostname;
      const match = /^([a-z0-9-]+)\.storage\.supabase\.co$/i.exec(host) || /^([a-z0-9-]+)\.supabase\.co$/i.exec(host);
      if (match) return `https://${match[1]}.supabase.co/storage/v1/object/public/${publicBucket}/${key}`;
    } catch {
      /* not a URL: fall through */
    }
    return `${endpoint.replace(/\/$/, "")}/${publicBucket}/${key}`;
  }
  return `https://${publicBucket}.s3.${region}.amazonaws.com/${key}`;
}

function s3Driver() {
  const config = s3Settings();
  const bucket = config.bucket;
  const publicBucket = config.publicBucket;
  let clientPromise;
  const sdk = () => import("@aws-sdk/client-s3");
  const client = () =>
    (clientPromise ??= sdk().then(
      ({ S3Client }) =>
        new S3Client({
          region: config.region,
          ...(config.endpoint ? { endpoint: config.endpoint } : {}),
          ...(config.forcePathStyle ? { forcePathStyle: true } : {}),
          credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
        }),
    ));

  return {
    name: "s3",
    async getJSON(key) {
      const { GetObjectCommand } = await sdk();
      try {
        const out = await (await client()).send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        return JSON.parse(await out.Body.transformToString());
      } catch (e) {
        if (e?.name === "NoSuchKey" || e?.$metadata?.httpStatusCode === 404) return null;
        throw e;
      }
    },
    async putJSON(key, obj) {
      const { PutObjectCommand } = await sdk();
      await (await client()).send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: JSON.stringify(obj), ContentType: "application/json", CacheControl: "no-store" }),
      );
    },
    async remove(key) {
      const { DeleteObjectCommand } = await sdk();
      await (await client()).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async list(prefix, max = 1000) {
      const { ListObjectsV2Command } = await sdk();
      const keys = [];
      let token;
      do {
        const out = await (await client()).send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token, MaxKeys: Math.min(1000, max - keys.length) }));
        (out.Contents ?? []).forEach((o) => keys.push(o.Key));
        token = out.IsTruncated && keys.length < max ? out.NextContinuationToken : undefined;
      } while (token);
      return keys;
    },
    async putBinary(key, buffer, contentType) {
      const { PutObjectCommand } = await sdk();
      await (await client()).send(
        new PutObjectCommand({ Bucket: publicBucket, Key: key, Body: buffer, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }),
      );
    },
    publicUrl(key) {
      return s3PublicUrl(key);
    },
  };
}

function fsDriver(root = path.resolve(".local-data")) {
  const file = (key) => path.join(root, ...key.split("/"));
  const walk = async (dir) => {
    const out = [];
    for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...(await walk(p)));
      else out.push(p);
    }
    return out;
  };
  return {
    name: "fs",
    root,
    async getJSON(key) {
      try {
        return JSON.parse(await fs.readFile(file(key), "utf8"));
      } catch (e) {
        if (e.code === "ENOENT") return null;
        throw e;
      }
    },
    async putJSON(key, obj) {
      await fs.mkdir(path.dirname(file(key)), { recursive: true });
      await fs.writeFile(file(key), JSON.stringify(obj, null, 2));
    },
    async remove(key) {
      await fs.rm(file(key), { force: true });
    },
    async list(prefix, max = 1000) {
      const keys = (await walk(root)).map((p) => path.relative(root, p).split(path.sep).join("/")).filter((k) => k.startsWith(prefix));
      return keys.slice(0, max);
    },
    async putBinary(key, buffer) {
      await fs.mkdir(path.dirname(file(key)), { recursive: true });
      await fs.writeFile(file(key), buffer);
    },
    publicUrl: (key) => `/__local/${key}`,
  };
}

export function memoryDriver() {
  const store = new Map();
  return {
    name: "memory",
    store,
    async getJSON(key) {
      return store.has(key) ? JSON.parse(store.get(key)) : null;
    },
    async putJSON(key, obj) {
      store.set(key, JSON.stringify(obj));
    },
    async remove(key) {
      store.delete(key);
    },
    async list(prefix, max = 1000) {
      return [...store.keys()].filter((k) => k.startsWith(prefix)).slice(0, max);
    },
    async putBinary(key, buffer) {
      store.set(key, buffer);
    },
    publicUrl: (key) => `https://test.invalid/${key}`,
  };
}

let current;

/**
 * Is a real storage backend available? When false the platform runs in DEMO MODE: the console and checkout use the
 * browser-local demo backend (src/demo) and the API refuses data calls with 503. Set DEMO_MODE=1 to force it locally.
 */
export function storageConfigured() {
  if (process.env.DEMO_MODE === "1") return false;
  if (current) return true;
  const wanted = env("STORAGE_DRIVER");
  if (wanted === "memory" || wanted === "fs") return true;
  if (env("S3_BUCKET")) return true;
  return !(process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production");
}

export function getStorage() {
  if (current) return current;
  const wanted = env("STORAGE_DRIVER");
  const production = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  if (wanted === "memory") current = memoryDriver();
  else if (wanted === "fs") current = fsDriver();
  else if (env("S3_BUCKET")) current = s3Driver();
  else if (!production) current = fsDriver();
  else throw new Error("Storage is not configured: set S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY (plus S3_ENDPOINT for Supabase Storage).");
  return current;
}

/** Test hook. */
export function setStorageForTests(driver) {
  current = driver;
}
