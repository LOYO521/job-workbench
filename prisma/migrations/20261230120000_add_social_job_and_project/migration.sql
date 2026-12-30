-- CreateTable
CREATE TABLE "SocialJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "company" TEXT NOT NULL,
    "nature" TEXT NOT NULL DEFAULT '自研',
    "client" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL,
    "jd" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '待投递',
    "appliedAt" DATETIME,
    "interviewAt" DATETIME,
    "salary" TEXT NOT NULL DEFAULT '',
    "contact" TEXT NOT NULL DEFAULT '',
    "contactInfo" TEXT NOT NULL DEFAULT '',
    "channel" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "matchScore" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "SocialJob_status_idx" ON "SocialJob"("status");

-- CreateIndex
CREATE INDEX "SocialJob_nature_idx" ON "SocialJob"("nature");

-- CreateIndex
CREATE INDEX "SocialJob_updatedAt_idx" ON "SocialJob"("updatedAt");

-- CreateIndex
CREATE INDEX "Project_updatedAt_idx" ON "Project"("updatedAt");
