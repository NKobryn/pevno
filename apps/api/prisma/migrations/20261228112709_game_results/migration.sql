-- CreateTable
CREATE TABLE "game_results" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "player_count" INTEGER NOT NULL,
    "report" JSONB NOT NULL,
    "finished_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "game_results_owner_id_finished_at_idx" ON "game_results"("owner_id", "finished_at");

-- AddForeignKey
ALTER TABLE "game_results" ADD CONSTRAINT "game_results_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
