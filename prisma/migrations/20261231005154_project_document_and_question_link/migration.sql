-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "company" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "role" TEXT NOT NULL DEFAULT '负责',
    "period" TEXT NOT NULL DEFAULT '',
    "techStack" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "highlights" TEXT NOT NULL DEFAULT '',
    "metrics" TEXT NOT NULL DEFAULT '',
    "keywords" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "sourceDoc" TEXT NOT NULL DEFAULT '',
    "document" TEXT NOT NULL DEFAULT '',
    "documentUpdatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Project" ("company", "createdAt", "description", "highlights", "id", "keywords", "link", "metrics", "name", "period", "role", "sourceDoc", "summary", "techStack", "updatedAt") SELECT "company", "createdAt", "description", "highlights", "id", "keywords", "link", "metrics", "name", "period", "role", "sourceDoc", "summary", "techStack", "updatedAt" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE INDEX "Project_updatedAt_idx" ON "Project"("updatedAt");
CREATE TABLE "new_QuestionBankItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'general',
    "tags" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "starred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT,
    CONSTRAINT "QuestionBankItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_QuestionBankItem" ("answer", "category", "createdAt", "id", "question", "source", "starred", "tags", "updatedAt") SELECT "answer", "category", "createdAt", "id", "question", "source", "starred", "tags", "updatedAt" FROM "QuestionBankItem";
DROP TABLE "QuestionBankItem";
ALTER TABLE "new_QuestionBankItem" RENAME TO "QuestionBankItem";
CREATE INDEX "QuestionBankItem_category_idx" ON "QuestionBankItem"("category");
CREATE INDEX "QuestionBankItem_projectId_idx" ON "QuestionBankItem"("projectId");
CREATE INDEX "QuestionBankItem_updatedAt_idx" ON "QuestionBankItem"("updatedAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
