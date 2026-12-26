-- Batas satu voucher per HP per minggu untuk game /game.
-- Jalankan SATU kali di database website, setelah 2026-12-26-game-voucher.sql.
-- Hanya menambah kolom kosong dan indeks.
BEGIN;

-- AlterTable
ALTER TABLE "GameVoucher" ADD COLUMN     "deviceHash" TEXT;

-- CreateIndex
CREATE INDEX "GameVoucher_deviceHash_createdAt_idx" ON "GameVoucher"("deviceHash", "createdAt");

-- CreateIndex
CREATE INDEX "GameVoucher_phone_createdAt_idx" ON "GameVoucher"("phone", "createdAt");

COMMIT;
