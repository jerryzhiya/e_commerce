import type { User } from "@prisma/client";

export interface PublicUserDTO {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: User["role"];
  tier: User["tier"];
  wishlistIds: string[];
  createdAt: Date;
}

export const AuthView = {
  toPublicUser(user: User): PublicUserDTO {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      tier: user.tier,
      wishlistIds: user.wishlistIds,
      createdAt: user.createdAt,
    };
  },

  authSuccess(message: string, user: User, token: string) {
    return {
      success: true,
      message,
      data: {
        user: AuthView.toPublicUser(user),
        token,
      },
    };
  },

  profileSuccess(user: User) {
    return {
      success: true,
      data: {
        user: AuthView.toPublicUser(user),
      },
    };
  },

  logoutSuccess() {
    return {
      success: true,
      message: "Signed out of D & N account",
    };
  },
};