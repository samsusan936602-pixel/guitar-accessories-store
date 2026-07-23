/**
 * QA helper: list admin account emails (read-only query).
 * Run: npx tsx test/qa-helpers/list-admins.ts
 */
import { PrismaClient } from "../../src/generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const p = new PrismaClient({ adapter });
p.user
  .findMany({ where: { role: "ADMIN" }, select: { email: true } })
  .then(async (u) => {
    console.log(JSON.stringify(u));
    await p.$disconnect();
  });
