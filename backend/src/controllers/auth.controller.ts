import crypto from "node:crypto";
import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { UserModel } from "../models/userModels.js";
import { AuthView } from "../views/auth.views.js";
import { sendPasswordResetEmail } from "../utils/mailer.js";

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120),
  email: z.string().trim().email("Please enter a valid email address"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Invalid or expired reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function buildResetUrl(rawToken: string): string {
  const frontendUrl =
    (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
}

function setSessionCookie(res: Response, userId: string, role: string): string {
  const token = jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });

  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    secure: env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });

  return token;
}

export const AuthController = {
  async register(req: Request, res: Response) {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const existing = await UserModel.findByEmail(parsed.data.email);
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists. Please sign in.",
        });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      const user = await UserModel.createCustomer({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone || undefined,
        passwordHash,
      });

      const token = setSessionCookie(res, user.id, user.role);
      return res
        .status(201)
        .json(AuthView.authSuccess("D & N account created", user, token));
    } catch (error) {
      console.error("Register error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to create account right now.",
      });
    }
  },

  async login(req: Request, res: Response) {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const user = await UserModel.findByEmail(parsed.data.email);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password.",
        });
      }

      const isValidPassword = await bcrypt.compare(
        parsed.data.password,
        user.passwordHash
      );
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password.",
        });
      }

      const token = setSessionCookie(res, user.id, user.role);
      return res
        .status(200)
        .json(AuthView.authSuccess("Signed in to D & N", user, token));
    } catch (error) {
      console.error("Login error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to sign in right now.",
      });
    }
  },

  async adminLogin(req: Request, res: Response) {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const user = await UserModel.findByEmail(parsed.data.email);
      if (!user || user.role !== "ADMIN") {
        return res.status(403).json({
          success: false,
          message: "Access denied. Administrator privileges are required.",
        });
      }

      const isValidPassword = await bcrypt.compare(
        parsed.data.password,
        user.passwordHash
      );
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          message: "Invalid administrator credentials.",
        });
      }

      const token = setSessionCookie(res, user.id, user.role);
      return res
        .status(200)
        .json(
          AuthView.authSuccess("Signed in to D & N Admin Portal", user, token)
        );
    } catch (error) {
      console.error("Admin login error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to sign in to Admin Portal right now.",
      });
    }
  },

  async forgotPassword(req: Request, res: Response) {
    try {
      const parsed = forgotPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          message:
            parsed.error.flatten().fieldErrors.email?.[0] ??
            "Please enter a valid email address.",
        });
      }

      const genericMessage =
        "If an account exists for that email address, password reset instructions have been sent.";

      const user = await UserModel.findByEmail(
        parsed.data.email.trim().toLowerCase()
      );
      if (!user) {
        return res.status(200).json({
          success: true,
          message: genericMessage,
        });
      }

      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = sha256Hex(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await UserModel.setPasswordResetToken(user.id, tokenHash, expiresAt);

      const resetUrl = buildResetUrl(rawToken);
      if (env.NODE_ENV !== "production") {
        console.info(
          `[Auth] Password reset link for ${user.email}: ${resetUrl} (token: ${rawToken})`
        );
      }

      try {
        await sendPasswordResetEmail({
          to: user.email,
          fullName: user.fullName,
          resetUrl,
          expiresInMinutes: 60,
        });
      } catch (mailError) {
        console.error("Password reset email delivery failed:", mailError);
      }

      return res.status(200).json({
        success: true,
        message: genericMessage,
        ...(env.NODE_ENV !== "production" ? { resetToken: rawToken } : {}),
      });
    } catch (error) {
      console.error("Forgot password error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to request password reset right now.",
      });
    }
  },

  async resetPassword(req: Request, res: Response) {
    try {
      const parsed = resetPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        const fieldErrors = parsed.error.flatten().fieldErrors;
        return res.status(400).json({
          success: false,
          message:
            fieldErrors.token?.[0] ??
            fieldErrors.password?.[0] ??
            "Invalid password reset input.",
        });
      }

      const tokenHash = sha256Hex(parsed.data.token.trim());
      const user = await UserModel.findByValidResetToken(tokenHash);
      if (!user) {
        return res.status(400).json({
          success: false,
          message:
            "This password reset token is invalid or has expired. Please request a new one.",
        });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      await UserModel.updatePasswordAndClearResetToken(user.id, passwordHash);

      return res.status(200).json({
        success: true,
        message:
          "Your password has been updated. You can now sign in with your new password.",
      });
    } catch (error) {
      console.error("Reset password error:", error);
      return res.status(500).json({
        success: false,
        message: "Unable to reset password right now.",
      });
    }
  },

  async me(req: Request, res: Response) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Not authenticated.",
      });
    }

    const freshUser = await UserModel.findById(req.user.id);
    if (!freshUser) {
      return res.status(401).json({
        success: false,
        message: "Account not found.",
      });
    }

    return res.status(200).json(AuthView.profileSuccess(freshUser));
  },

  async logout(_req: Request, res: Response) {
    res.clearCookie(env.COOKIE_NAME, {
      httpOnly: true,
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
    });

    return res.status(200).json(AuthView.logoutSuccess());
  },
};