CREATE TABLE "GuardianPortalContent" (
    "id" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GuardianPortalContent_pkey" PRIMARY KEY ("id")
);
