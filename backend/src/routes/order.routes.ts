import { Router } from "express";
import { OrderController } from "../controllers/oder.controller.js";
import { requireAdmin } from "../middleware/requireAdmin.middleware.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/", requireAuth, OrderController.create);
router.get("/my", requireAuth, OrderController.listMyOrders);
router.get("/", requireAuth, requireAdmin, OrderController.listAllForAdmin);
router.get("/:id", requireAuth, OrderController.getOne);
router.patch(
  "/:id/status",
  requireAuth,
  requireAdmin,
  OrderController.updateStatus
);
router.patch(
  "/:id/fulfillment",
  requireAuth,
  requireAdmin,
  OrderController.updateStatus
);

export default router;