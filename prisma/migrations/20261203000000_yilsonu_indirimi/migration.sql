-- Yilsonu Indirimi (yalniz ekleme, kullanici onayli 2026-12-03). Satir yazilmaz.
-- CreateTable
CREATE TABLE "YilsonuSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "active" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3) NOT NULL,
    "updatedByEmail" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "YilsonuSettings_pkey" PRIMARY KEY ("id")
);
