-- Tabel voucher untuk game /game dan halaman /admin/voucher.
-- Jalankan SATU kali di database website (bukan Falya Hub), misalnya lewat
-- SQL Editor. Hanya menambah satu tabel baru; tabel lama tidak disentuh.
-- Kalau ada yang gagal, seluruhnya dibatalkan.
BEGIN;

-- CreateTable
CREATE TABLE "GameVoucher" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "rewardScore" INTEGER NOT NULL,
    "rewardName" TEXT NOT NULL,
    "minPurchase" INTEGER NOT NULL,
    "playerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "activePhone" TEXT,
    "ipHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "redeemedAt" TIMESTAMP(3),
    "redeemedBy" TEXT,
    "replacedAt" TIMESTAMP(3),

    CONSTRAINT "GameVoucher_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameVoucher_code_key" ON "GameVoucher"("code");

-- CreateIndex
CREATE UNIQUE INDEX "GameVoucher_ticketId_key" ON "GameVoucher"("ticketId");

-- CreateIndex
CREATE UNIQUE INDEX "GameVoucher_activePhone_key" ON "GameVoucher"("activePhone");

-- CreateIndex
CREATE INDEX "GameVoucher_createdAt_idx" ON "GameVoucher"("createdAt");

-- CreateIndex
CREATE INDEX "GameVoucher_ipHash_createdAt_idx" ON "GameVoucher"("ipHash", "createdAt");

COMMIT;
