import { ClientTier, Role } from "@prisma/client";
import { prisma } from "../config/prisma.js";

export interface CreateCustomerInput {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
}

export const UserModel = {
  findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  },

  findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  createCustomer(data: CreateCustomerInput) {
    return prisma.user.create({
      data: {
        fullName: data.fullName.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone?.trim() || null,
        passwordHash: data.passwordHash,
        role: Role.CUSTOMER,
        tier: ClientTier.ATELIER_MEMBER,
      },
    });
  },

  setPasswordResetToken(
    userId: string,
    resetTokenHash: string,
    resetTokenExpiresAt: Date
  ) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        resetTokenHash,
        resetTokenExpiresAt,
      },
    });
  },

  findByValidResetToken(resetTokenHash: string) {
    return prisma.user.findFirst({
      where: {
        resetTokenHash,
        resetTokenExpiresAt: {
          gt: new Date(),
        },
      },
    });
  },

  updatePasswordAndClearResetToken(userId: string, passwordHash: string) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });
  },
};