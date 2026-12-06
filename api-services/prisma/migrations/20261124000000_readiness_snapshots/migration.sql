CREATE TABLE "readiness_snapshots" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "signals" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "readiness_snapshots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "readiness_snapshots_userId_event_key" ON "readiness_snapshots"("userId", "event");
CREATE INDEX "readiness_snapshots_userId_createdAt_idx" ON "readiness_snapshots"("userId", "createdAt");
ALTER TABLE "readiness_snapshots" ADD CONSTRAINT "readiness_snapshots_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
