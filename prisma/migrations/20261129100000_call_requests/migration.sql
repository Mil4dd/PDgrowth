CREATE TYPE "CallRequestStatus" AS ENUM ('WAITING', 'IN_PROGRESS', 'DONE');
CREATE TABLE "CallRequest" (
  "id" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "requesterId" TEXT NOT NULL,
  "note" TEXT,
  "status" "CallRequestStatus" NOT NULL DEFAULT 'WAITING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CallRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CallRequest_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CallRequest_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CallRequest_caseId_status_idx" ON "CallRequest"("caseId", "status");
CREATE INDEX "CallRequest_requesterId_createdAt_idx" ON "CallRequest"("requesterId", "createdAt");
CREATE UNIQUE INDEX "CallRequest_one_open_per_requester" ON "CallRequest"("caseId", "requesterId") WHERE "status" <> 'DONE';
