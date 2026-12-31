import { describe, expect, it } from "vitest";
import { s3Settings, s3PublicUrl } from "../../api/_lib/storage.js";

describe("S3 configuration (Supabase Storage / AWS)", () => {
  it("uses AWS virtual-host defaults when no endpoint is set", () => {
    const env = { S3_BUCKET: "jays-bistro-data", S3_REGION: "eu-west-1", S3_ACCESS_KEY_ID: "AK", S3_SECRET_ACCESS_KEY: "SK" };
    expect(s3Settings(env)).toEqual({
      bucket: "jays-bistro-data",
      publicBucket: "jays-bistro-data",
      region: "eu-west-1",
      endpoint: undefined,
      forcePathStyle: false,
      accessKeyId: "AK",
      secretAccessKey: "SK",
    });
    expect(s3PublicUrl("images/a.webp", env)).toBe("https://jays-bistro-data.s3.eu-west-1.amazonaws.com/images/a.webp");
  });

  it("supports Supabase Storage S3 with path-style requests and public bucket URLs", () => {
    const env = {
      S3_ENDPOINT: "https://abcdef.storage.supabase.co/storage/v1/s3",
      S3_REGION: "eu-central-1",
      S3_BUCKET: "jb-private",
      S3_PUBLIC_BUCKET: "jb-images",
      S3_ACCESS_KEY_ID: "AK",
      S3_SECRET_ACCESS_KEY: "SK",
    };
    expect(s3Settings(env)).toMatchObject({ bucket: "jb-private", publicBucket: "jb-images", region: "eu-central-1", endpoint: env.S3_ENDPOINT, forcePathStyle: true });
    expect(s3PublicUrl("images/dish.jpg", env)).toBe("https://abcdef.supabase.co/storage/v1/object/public/jb-images/images/dish.jpg");
    expect(s3Settings({ ...env, S3_PUBLIC_BUCKET: "" }).publicBucket).toBe("jb-private");
    expect(s3Settings({ ...env, S3_FORCE_PATH_STYLE: "0" }).forcePathStyle).toBe(false);
  });

  it("honours an explicit public base URL and generic S3-compatible endpoints", () => {
    expect(s3PublicUrl("images/a.webp", { S3_PUBLIC_BASE_URL: "https://cdn.example.com/menu/", S3_BUCKET: "b" })).toBe("https://cdn.example.com/menu/images/a.webp");
    expect(s3PublicUrl("images/a.webp", { S3_ENDPOINT: "https://minio.example.com/s3", S3_BUCKET: "data", S3_PUBLIC_BUCKET: "photos" })).toBe("https://minio.example.com/s3/photos/images/a.webp");
  });
});
