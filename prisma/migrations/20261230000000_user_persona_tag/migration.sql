-- Older databases may already have personaTag from prisma db push.
-- The first column named personaTag wins in the view, preserving any existing value.
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TEMP VIEW "persona_source" AS SELECT *, NULL AS "personaTag" FROM "User";
CREATE TABLE "User_with_persona" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "username" TEXT NOT NULL,
  "email" TEXT,
  "password" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "avatar" TEXT,
  "bio" TEXT,
  "profession" TEXT,
  "personaTag" TEXT,
  "socialLinks" TEXT NOT NULL DEFAULT '{}',
  "role" TEXT NOT NULL DEFAULT 'USER',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
INSERT INTO "User_with_persona" SELECT
  "id", "username", "email", "password", "name", "avatar", "bio", "profession",
  "personaTag", "socialLinks", "role", "createdAt", "updatedAt" FROM "persona_source";
DROP VIEW "persona_source";
DROP TABLE "User";
ALTER TABLE "User_with_persona" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
COMMIT;
PRAGMA foreign_keys=ON;
