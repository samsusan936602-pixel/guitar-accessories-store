import { prisma } from "@/lib/server/prisma";
import { Prisma } from "@/generated/prisma";

export interface AddressInput {
  label?: string;
  recipient: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode: string;
  countryCode: string;
  isDefault?: boolean;
}

const addressSelect = {
  id: true,
  label: true,
  recipient: true,
  line1: true,
  line2: true,
  city: true,
  region: true,
  postalCode: true,
  countryCode: true,
  isDefault: true,
} satisfies Prisma.AddressSelect;

export async function listAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    select: addressSelect,
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}

export async function getAddress(userId: string, addressId: string) {
  const address = await prisma.address.findFirst({
    where: { id: addressId, userId },
    select: addressSelect,
  });
  if (!address) throw new Error("NOT_FOUND");
  return address;
}

export async function createAddress(userId: string, input: AddressInput) {
  if (input.isDefault) {
    await prisma.address.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }

  return prisma.address.create({
    data: { ...input, userId },
    select: addressSelect,
  });
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: AddressInput,
) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  if (input.isDefault) {
    await prisma.address.updateMany({
      where: { userId, id: { not: addressId } },
      data: { isDefault: false },
    });
  }

  return prisma.address.update({
    where: { id: addressId },
    data: input,
    select: addressSelect,
  });
}

export async function deleteAddress(userId: string, addressId: string) {
  const existing = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });
  if (!existing) throw new Error("NOT_FOUND");

  await prisma.address.delete({ where: { id: addressId } });
}
