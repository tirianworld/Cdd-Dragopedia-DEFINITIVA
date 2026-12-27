import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import os from "os";

export const IMGUR_REGION_BLOCK_SIZE = 34641;
export const IMGUR_REGION_BLOCK_SHA256 =
  "faa24ec881e6040655c187a681d6dc496eb8aa41e1bd0652a180b3a40b457187";

export function isImgurRegionBlockBuffer(buf: Buffer): boolean {
  if (!buf || buf.length !== IMGUR_REGION_BLOCK_SIZE) return false;
  return crypto.createHash("sha256").update(buf).digest("hex") === IMGUR_REGION_BLOCK_SHA256;
}

export function isImgurRegionBlockFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size !== IMGUR_REGION_BLOCK_SIZE) return false;
    return isImgurRegionBlockBuffer(fs.readFileSync(filePath));
  } catch {
    return false;
  }
}

export function registerImageProxyRoutes(app: Express): void {
  // Robust Image Proxy endpoint to bypass CORS and anti-hotlinking protections
  app.get("/api/proxy-image", async (req: Request, res: Response) => {
    const targetUrl = req.query.url as string;
    if (!targetUrl || typeof targetUrl !== "string") {
      return res.status(400).json({ error: "Missing or invalid url query parameter" });
    }

    if (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
      return res.status(400).json({ error: "Invalid protocol" });
    }

    try {
      const urlHash = crypto.createHash("md5").update(targetUrl).digest("hex");
      const cacheDir = path.join(os.tmpdir(), "dragopedia-image-cache");
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      const metaFile = path.join(cacheDir, `${urlHash}.meta.json`);
      const dataFile = path.join(cacheDir, `${urlHash}.bin`);

      // Serve from cache if available (skip if cached file is Imgur's region-block placeholder)
      if (fs.existsSync(metaFile) && fs.existsSync(dataFile) && !isImgurRegionBlockFile(dataFile)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
          res.setHeader("Content-Type", meta.contentType || "image/jpeg");
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          res.setHeader("Access-Control-Allow-Origin", "*");
          return res.sendFile(dataFile);
        } catch {
          // Fallback to live fetch
        }
      }

      // Determine custom referer to bypass hotlink blocks (omit Referer for Imgur)
      let referer: string | undefined = "https://caldo-de-dragon.fandom.com/";
      try {
        const parsed = new URL(targetUrl);
        if (parsed.hostname.includes("imgur.com")) {
          referer = undefined;
        } else if (parsed.hostname.includes("fandom.com") || parsed.hostname.includes("nocookie.net")) {
          referer = "https://caldo-de-dragon.fandom.com/";
        } else if (parsed.hostname.includes("artstation.com")) {
          referer = "https://www.artstation.com/";
        } else if (parsed.hostname.includes("deviantart.com") || parsed.hostname.includes("wixmp.com")) {
          referer = "https://www.deviantart.com/";
        } else {
          referer = `${parsed.protocol}//${parsed.hostname}/`;
        }
      } catch {
        // Ignore
      }

      const fetchHeaders: Record<string, string> = {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      };
      if (referer) fetchHeaders["Referer"] = referer;

      const response = await fetch(targetUrl, { headers: fetchHeaders });

      if (!response.ok) {
        console.warn(`[Image Proxy] Upstream returned status ${response.status} for ${targetUrl}`);
        return res.status(response.status).send(`Failed to fetch image: ${response.statusText}`);
      }

      const contentType = response.headers.get("content-type") || "image/jpeg";
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Reject Imgur "Content not viewable in your region" placeholder so it never caches or displays
      if (isImgurRegionBlockBuffer(buffer)) {
        console.warn(`[Image Proxy] Blocked Imgur region placeholder for ${targetUrl}`);
        return res.status(404).send("Image unavailable in region");
      }

      try {
        fs.writeFileSync(dataFile, buffer);
        fs.writeFileSync(metaFile, JSON.stringify({ contentType, cachedAt: Date.now(), url: targetUrl }));
      } catch (saveErr) {
        console.warn("[Image Proxy] Could not write cache:", saveErr);
      }

      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.send(buffer);
    } catch (err: any) {
      console.error("[Image Proxy Error]:", err.message);
      res.status(500).json({ error: "Image proxy error", details: err.message });
    }
  });
}
