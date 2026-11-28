import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UserModel } from "../models/userModels.js";
import { AuthView, type PublicUserDTO } from "../views/auth.views.js";

interface SessionPayload extends jwt.JwtPayload {
  sub: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: PublicUserDTO;
    }
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

async function resolveAuthenticatedUser(
  req: Request
): Promise<PublicUserDTO | null> {
  const token = extractToken(req);
  if (!token) return null;

  const decoded = jwt.verify(token, env.JWT_SECRET) as SessionPayload;
  if (!decoded.sub) return null;

  const user = await UserModel.findById(decoded.sub);
  if (!user) return null;

  return AuthView.toPublicUser(user);
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    const publicUser = await resolveAuthenticatedUser(req);
    if (publicUser) {
      req.user = publicUser;
    }
  } catch {
    // Ignore invalid/expired token on public read routes
  }
  return next();
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please create an account or sign in to continue with D & N.",
      });
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as SessionPayload;
    if (!decoded.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid session token.",
      });
    }

    const user = await UserModel.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account no longer exists.",
      });
    }

    req.user = AuthView.toPublicUser(user);
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Your session has expired. Please sign in again.",
    });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Please sign in to continue with D & N.",
    });
  }

  if (req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Administrator privileges are required.",
    });
  }

  return next();
}