import { Router } from "express";
import { ProductController } from "../controllers/product.controller.js";
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
} from "../middleware/auth.middleware.js";

export const productRouter = Router();

productRouter.get("/", optionalAuth, ProductController.list);
productRouter.get("/:idOrSlug", optionalAuth, ProductController.getOne);

productRouter.post("/", requireAuth, requireAdmin, ProductController.create);
productRouter.put("/:id", requireAuth, requireAdmin, ProductController.update);
productRouter.delete("/:id", requireAuth, requireAdmin, ProductController.remove);

export default productRouter;