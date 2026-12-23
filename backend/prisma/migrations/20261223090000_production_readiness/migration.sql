-- Production readiness: reviews, route alerts, carrier verification, support tickets,
-- password resets, freight receipt, alert links. Additive only.

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TicketCategory" AS ENUM ('DAMAGED_OR_LOST', 'LATE_OR_NO_SHOW', 'PAYMENT', 'BEHAVIOUR', 'ACCOUNT', 'OTHER');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'RESOLVED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "rating_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rating_sum" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "verified_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "shipments" ADD COLUMN     "freight_paid_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "link" VARCHAR(300);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shipment_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "rating" SMALLINT NOT NULL,
    "comment" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "route_alerts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shipper_id" UUID NOT NULL,
    "origin_city_id" INTEGER NOT NULL,
    "destination_city_id" INTEGER NOT NULL,
    "weight_kg" INTEGER NOT NULL,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "match_count" INTEGER NOT NULL DEFAULT 0,
    "last_matched_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "route_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carrier_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "carrier_id" UUID NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "cnic_photo" BYTEA,
    "cnic_mime" VARCHAR(20) NOT NULL,
    "vehicle_photo" BYTEA,
    "vehicle_mime" VARCHAR(20) NOT NULL,
    "review_note" VARCHAR(300),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carrier_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "shipment_id" UUID,
    "category" "TicketCategory" NOT NULL,
    "message" VARCHAR(1000) NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "reply" VARCHAR(1000),
    "answered_by_id" UUID,
    "answered_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_resets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64),
    "issued_by_id" UUID,
    "issued_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_resets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reviews_subject_id_created_at_idx" ON "reviews"("subject_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "reviews_shipment_id_author_id_key" ON "reviews"("shipment_id", "author_id");

-- CreateIndex
CREATE INDEX "route_alerts_origin_city_id_destination_city_id_date_to_idx" ON "route_alerts"("origin_city_id", "destination_city_id", "date_to");

-- CreateIndex
CREATE INDEX "route_alerts_shipper_id_created_at_idx" ON "route_alerts"("shipper_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "carrier_verifications_carrier_id_created_at_idx" ON "carrier_verifications"("carrier_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "carrier_verifications_status_created_at_idx" ON "carrier_verifications"("status", "created_at");

-- CreateIndex
CREATE INDEX "support_tickets_user_id_created_at_idx" ON "support_tickets"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "support_tickets_status_created_at_idx" ON "support_tickets"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "password_resets_token_hash_key" ON "password_resets"("token_hash");

-- CreateIndex
CREATE INDEX "password_resets_user_id_created_at_idx" ON "password_resets"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_shipper_id_fkey" FOREIGN KEY ("shipper_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_origin_city_id_fkey" FOREIGN KEY ("origin_city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_destination_city_id_fkey" FOREIGN KEY ("destination_city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_verifications" ADD CONSTRAINT "carrier_verifications_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carrier_verifications" ADD CONSTRAINT "carrier_verifications_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_answered_by_id_fkey" FOREIGN KEY ("answered_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rules Prisma cannot express.
ALTER TABLE "users" ADD CONSTRAINT "users_rating_totals_check" CHECK ("rating_count" >= 0 AND "rating_sum" BETWEEN "rating_count" AND "rating_count" * 5);
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_not_self_check" CHECK ("author_id" <> "subject_id");
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_route_check" CHECK ("origin_city_id" <> "destination_city_id");
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_weight_check" CHECK ("weight_kg" BETWEEN 1 AND 60000);
ALTER TABLE "route_alerts" ADD CONSTRAINT "route_alerts_dates_check" CHECK ("date_to" >= "date_from");
ALTER TABLE "carrier_verifications" ADD CONSTRAINT "carrier_verifications_mime_check" CHECK ("cnic_mime" IN ('image/jpeg', 'image/png', 'image/webp') AND "vehicle_mime" IN ('image/jpeg', 'image/png', 'image/webp'));
ALTER TABLE "carrier_verifications" ADD CONSTRAINT "carrier_verifications_size_check" CHECK (octet_length("cnic_photo") <= 1048576 AND octet_length("vehicle_photo") <= 1048576);
-- One submission waiting per carrier.
CREATE UNIQUE INDEX "carrier_verifications_one_pending_key" ON "carrier_verifications"("carrier_id") WHERE "status" = 'PENDING';
