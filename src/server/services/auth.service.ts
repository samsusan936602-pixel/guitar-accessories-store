import { prisma } from "@/lib/server/prisma";
import {
  hashPassword,
  verifyPassword,
  signToken,
} from "@/lib/server/auth";
import { Prisma } from "@/generated/prisma";
import { toUserDto } from "./user.mapper";

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export async function registerUser(input: CreateUserInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw new Error("EMAIL_EXISTS");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      name: input.name,
    },
    select: userSelect,
  });

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { token, user: toUserDto(user) };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...userSelect,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  const { passwordHash: _, ...userWithoutPassword } = user;
  return { token, user: toUserDto(userWithoutPassword) };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });

  if (!user) {
    throw new Error("NOT_FOUND");
  }

  return toUserDto(user);
}
