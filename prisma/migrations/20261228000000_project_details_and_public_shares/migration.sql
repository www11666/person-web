ALTER TABLE "Project" ADD COLUMN "details" TEXT NOT NULL DEFAULT '';

CREATE TABLE "PublicShare" (
  "token" TEXT NOT NULL PRIMARY KEY,
  "postId" TEXT REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "projectId" TEXT REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "noteId" TEXT REFERENCES "Note"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PublicShare_postId_key" ON "PublicShare"("postId");
CREATE UNIQUE INDEX "PublicShare_projectId_key" ON "PublicShare"("projectId");
CREATE UNIQUE INDEX "PublicShare_noteId_key" ON "PublicShare"("noteId");
