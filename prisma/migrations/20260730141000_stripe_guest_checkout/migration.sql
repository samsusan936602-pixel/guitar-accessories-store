-- CreateEnum
CREATE TYPE "CheckoutRecordStatus" AS ENUM ('OPEN', 'COMPLETED', 'EXPIRED');

-- AlterTable
ALTER TABLE "Cart"
  ADD COLUMN "guestTokenHash" TEXT,
  ALTER COLUMN "userId" DROP NOT NULL;

-- Existing orders are authenticated, so their user email provides a safe
-- non-null backfill before guest orders are enabled.
ALTER TABLE "Order"
  ADD COLUMN "customerEmail" TEXT,
  ADD COLUMN "stripeCheckoutSessionId" TEXT,
  ADD COLUMN "shippingMinor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "taxMinor" INTEGER NOT NULL DEFAULT 0,
  ALTER COLUMN "userId" DROP NOT NULL;

UPDATE "Order" AS orders
SET "customerEmail" = users."email"
FROM "User" AS users
WHERE orders."userId" = users."id";

ALTER TABLE "Order"
  ALTER COLUMN "customerEmail" SET NOT NULL;

-- CreateTable
CREATE TABLE "CheckoutRecord" (
  "id" TEXT NOT NULL,
  "stripeSessionId" TEXT,
  "ownerKey" TEXT NOT NULL,
  "cartId" TEXT NOT NULL,
  "cartFingerprint" TEXT NOT NULL,
  "cartSnapshot" JSONB NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "subtotalMinor" INTEGER NOT NULL,
  "shippingMinor" INTEGER NOT NULL,
  "status" "CheckoutRecordStatus" NOT NULL DEFAULT 'OPEN',
  "attempt" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CheckoutRecord_pkey" PRIMARY KEY ("id")
);

-- Cart ownership must be exactly one of authenticated user or guest token.
ALTER TABLE "Cart"
  ADD CONSTRAINT "Cart_exactly_one_owner_check"
  CHECK (
    (CASE WHEN "userId" IS NULL THEN 0 ELSE 1 END) +
    (CASE WHEN "guestTokenHash" IS NULL THEN 0 ELSE 1 END) = 1
  );

-- CreateIndex
CREATE UNIQUE INDEX "Cart_guestTokenHash_key"
  ON "Cart"("guestTokenHash");

CREATE UNIQUE INDEX "Order_stripeCheckoutSessionId_key"
  ON "Order"("stripeCheckoutSessionId");

CREATE UNIQUE INDEX "CheckoutRecord_stripeSessionId_key"
  ON "CheckoutRecord"("stripeSessionId");

CREATE UNIQUE INDEX "CheckoutRecord_ownerKey_cartFingerprint_key"
  ON "CheckoutRecord"("ownerKey", "cartFingerprint");

CREATE INDEX "CheckoutRecord_cartId_status_idx"
  ON "CheckoutRecord"("cartId", "status");

CREATE INDEX "CheckoutRecord_createdAt_idx"
  ON "CheckoutRecord"("createdAt");
