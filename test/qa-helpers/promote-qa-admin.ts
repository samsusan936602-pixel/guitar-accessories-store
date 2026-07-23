/**
 * QA helper: promote the QA test account to ADMIN for admin-API verification.
 * Run: npx tsx test/qa-helpers/promote-qa-admin.ts
 */
import { PrismaClient } from "../../src/generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const p = new PrismaClient({ adapter });
p.user
  .update({
    where: { email: "qa-admin-r1@example.com" },
    data: { role: "ADMIN" },
    select: { email: true, role: true },
  })
  .then(async (u) => {
    console.log(JSON.stringify(u));
    await p.$disconnect();
  });
