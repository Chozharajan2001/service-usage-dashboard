-- CreateTable
CREATE TABLE "UsageRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sourceRow" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "sourceService" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "requests" INTEGER NOT NULL,
    "errors" INTEGER NOT NULL,
    "p95Ms" INTEGER,
    "costCents" INTEGER
);

-- CreateTable
CREATE TABLE "DataQualityIssue" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "sourceRow" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "sourceService" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "rawRecordJson" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_sourceRow_key" ON "UsageRecord"("sourceRow");

-- CreateIndex
CREATE INDEX "UsageRecord_service_date_idx" ON "UsageRecord"("service", "date");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_date_service_key" ON "UsageRecord"("date", "service");

-- CreateIndex
CREATE INDEX "DataQualityIssue_date_idx" ON "DataQualityIssue"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DataQualityIssue_sourceRow_code_key" ON "DataQualityIssue"("sourceRow", "code");
