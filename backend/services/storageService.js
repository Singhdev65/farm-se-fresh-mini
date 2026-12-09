// Where uploaded images go.
//
// Default: the local uploads/ folder, served by the API at /uploads. Fine for a
// single server with a persistent disk.
// Set S3_BUCKET (plus S3_PUBLIC_URL and credentials) to use any S3-compatible
// store instead: AWS S3, Cloudflare R2, DigitalOcean Spaces, MinIO. Needed when
// the API runs on more than one container or on a host without a lasting disk.
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const IMAGE_TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

// Check the file's first bytes, not just the type the browser claimed.
const sniffImage = (buf) => {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.subarray(0, 6).toString("ascii").startsWith("GIF8")) return "image/gif";
  return null;
};

let s3;
const getS3 = () => {
  if (!s3) {
    const { S3Client } = require("@aws-sdk/client-s3");
    s3 = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
          : undefined,
    });
  }
  return s3;
};

const usesS3 = () => Boolean(process.env.S3_BUCKET);

/**
 * Store an image and return its public URL.
 * @param {Buffer} buffer file contents
 * @param {{ folder?: string, baseUrl?: string }} opts baseUrl is the API's own URL, for local files
 */
const saveImage = async (buffer, { folder = "images", baseUrl = "" } = {}) => {
  const type = sniffImage(buffer);
  if (!type) {
    const err = new Error("Only JPG, PNG, WebP or GIF images are allowed");
    err.status = 400;
    throw err;
  }
  const name = `${crypto.randomUUID()}${IMAGE_TYPES[type]}`;

  if (usesS3()) {
    const { PutObjectCommand } = require("@aws-sdk/client-s3");
    const prefix = (process.env.S3_PREFIX || "").replace(/^\/+|\/+$/g, "");
    const key = [prefix, folder, name].filter(Boolean).join("/");
    await getS3().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: type,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );
    return `${process.env.S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOADS_DIR, name), buffer);
  const base = (process.env.PUBLIC_API_URL || baseUrl || "").replace(/\/$/, "");
  return `${base}/uploads/${name}`;
};

module.exports = { saveImage, sniffImage, usesS3, IMAGE_TYPES };
