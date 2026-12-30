-- 曲水打通：Track 增加按语 note（曲水页签上的「一句按语」，可空）
-- AlterTable
ALTER TABLE "Track" ADD COLUMN "note" TEXT;
