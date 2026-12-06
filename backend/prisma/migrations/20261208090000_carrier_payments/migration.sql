-- Carrier payments of platform dues (Easypaisa / JazzCash + screenshot, verified by an admin).
-- Additive only.

CREATE TYPE "PaymentMethod" AS ENUM ('EASYPAISA', 'JAZZCASH');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

CREATE TABLE "carrier_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "carrier_id" UUID NOT NULL,
    "amount_paisa" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "transaction_ref" VARCHAR(40) NOT NULL,
    "screenshot" BYTEA NOT NULL,
    "mime_type" VARCHAR(20) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "review_note" VARCHAR(300),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "carrier_payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "carrier_payments_amount_check" CHECK ("amount_paisa" BETWEEN 100 AND 1000000000),
    CONSTRAINT "carrier_payments_mime_check" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT "carrier_payments_size_check" CHECK ("size_bytes" BETWEEN 1 AND 1048576)
);

CREATE INDEX "carrier_payments_carrier_id_created_at_idx" ON "carrier_payments"("carrier_id", "created_at" DESC);
CREATE INDEX "carrier_payments_status_created_at_idx" ON "carrier_payments"("status", "created_at" DESC);

-- One live claim per transaction ID: a rejected payment frees its ID for a corrected resubmission.
CREATE UNIQUE INDEX "carrier_payments_live_ref_key" ON "carrier_payments"("method", "transaction_ref") WHERE "status" <> 'REJECTED';

ALTER TABLE "carrier_payments" ADD CONSTRAINT "carrier_payments_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "carrier_payments" ADD CONSTRAINT "carrier_payments_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Admin audit log can now point at payments.
ALTER TABLE "admin_actions" DROP CONSTRAINT "admin_actions_target_type_check";
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_target_type_check" CHECK ("target_type" IN ('USER', 'TRIP', 'SHIPMENT', 'PAYMENT'));
