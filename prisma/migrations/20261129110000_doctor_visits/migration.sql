CREATE TABLE "DoctorVisit" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "visitedAt" DATE NOT NULL,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DoctorVisit_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DoctorVisit_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "PatientCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DoctorVisit_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "DoctorVisit_caseId_doctorId_visitedAt_createdAt_idx" ON "DoctorVisit"("caseId", "doctorId", "visitedAt", "createdAt");
