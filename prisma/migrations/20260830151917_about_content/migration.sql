-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SiteSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "siteTitle" TEXT NOT NULL,
    "siteDescription" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorBio" TEXT NOT NULL,
    "avatar" TEXT,
    "socialLinks" TEXT NOT NULL DEFAULT '{}',
    "aboutContent" TEXT NOT NULL DEFAULT '',
    "commentEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_SiteSetting" ("authorBio", "authorName", "avatar", "commentEnabled", "createdAt", "id", "siteDescription", "siteTitle", "socialLinks", "updatedAt") SELECT "authorBio", "authorName", "avatar", "commentEnabled", "createdAt", "id", "siteDescription", "siteTitle", "socialLinks", "updatedAt" FROM "SiteSetting";
DROP TABLE "SiteSetting";
ALTER TABLE "new_SiteSetting" RENAME TO "SiteSetting";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
