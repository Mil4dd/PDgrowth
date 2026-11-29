ALTER TABLE "DoctorVisit" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "DoctorVisitVersion" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "editorId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "visitedAt" DATE NOT NULL,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "notes" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DoctorVisitVersion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DoctorVisitVersion_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "DoctorVisit"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DoctorVisitVersion_editorId_fkey" FOREIGN KEY ("editorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DoctorVisitVersion_visitId_revision_key" ON "DoctorVisitVersion"("visitId", "revision");
