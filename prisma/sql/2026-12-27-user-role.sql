-- Role akun untuk login /admin: "admin" atau "kasir".
-- Jalankan SATU kali di database website, SEBELUM kode yang memakainya terbit
-- (tanpa kolom ini login admin gagal). Semua akun yang sudah ada menjadi admin.
ALTER TABLE "User" ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'admin';
