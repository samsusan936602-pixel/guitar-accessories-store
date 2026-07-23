import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";
import { toUserDto } from "./user.mapper";

export interface UpdateProfileInput {
  name?: string;
  email?: string;
}

const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });
  if (!user) throw new Error("NOT_FOUND");
  return toUserDto(user);
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  if (input.email) {
    const existing = await prisma.user.findFirst({
      where: {
        email: input.email,
        id: { not: userId },
      },
    });
    if (existing) throw new Error("EMAIL_EXISTS");
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
    select: userSelect,
  });
  return toUserDto(user);
}
