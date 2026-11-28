import { Router } from "express";
import multer from "multer";
import { UploadController } from "../controllers/upload.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/requireAdmin.middleware.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per image
    files: 8,
  },
});

router.post(
  "/images",
  requireAuth,
  requireAdmin,
  upload.array("images", 8),
  UploadController.uploadGarmentImages
);

export default router;