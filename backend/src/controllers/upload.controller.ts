import crypto from "node:crypto";
import type { Request, Response } from "express";
import { env } from "../config/env.js";

interface UploadedMulterFile {
  fieldname: string;
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

function uploadBufferToCloudinary(
  buffer: Buffer,
  folder = "dn-collections/garments"
): Promise<{ secureUrl: string; publicId: string }> {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return Promise.reject(
      new Error("Cloudinary credentials are not configured on the server.")
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto
    .createHash("sha1")
    .update(signaturePayload)
    .digest("hex");

  const formData = new FormData();
  const uint8 = new Uint8Array(buffer);
  const blob = new Blob([uint8], { type: "application/octet-stream" });
  formData.append("file", blob);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

  return fetch(endpoint, {
    method: "POST",
    body: formData,
  }).then(async (response) => {
    const json = (await response.json()) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    };

    if (!response.ok || !json.secure_url) {
      throw new Error(
        json.error?.message || "Cloudinary image upload failed."
      );
    }

    return {
      secureUrl: json.secure_url,
      publicId: json.public_id ?? "",
    };
  });
}

export const UploadController = {
  async uploadGarmentImages(req: Request, res: Response) {
    try {
      const files = (req.files as UploadedMulterFile[] | undefined) ?? [];

      if (files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Select at least one image file to upload.",
        });
      }

      for (const file of files) {
        if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
          return res.status(400).json({
            success: false,
            message: `Unsupported file type "${file.mimetype}" for "${file.originalname}". Use JPG, PNG, WebP, or AVIF.`,
          });
        }
      }

      const uploaded = await Promise.all(
        files.map((file) => uploadBufferToCloudinary(file.buffer))
      );

      return res.status(201).json({
        success: true,
        message: "Images uploaded to Cloudinary.",
        data: {
          urls: uploaded.map((item) => item.secureUrl),
          uploads: uploaded,
        },
      });
    } catch (error) {
      console.error("Upload garment images error:", error);
      return res.status(500).json({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Failed to upload garment images.",
      });
    }
  },
};