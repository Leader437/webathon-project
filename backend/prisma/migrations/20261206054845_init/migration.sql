-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SHIPPER', 'CARRIER', 'ADMIN');

-- CreateEnum
CREATE TYPE "Province" AS ENUM ('SINDH', 'PUNJAB', 'KHYBER_PAKHTUNKHWA', 'BALOCHISTAN', 'ISLAMABAD_CAPITAL_TERRITORY', 'GILGIT_BALTISTAN', 'AZAD_KASHMIR');

-- CreateEnum
CREATE TYPE "TruckType" AS ENUM ('SHEHZORE', 'MAZDA', 'SIX_WHEELER', 'TEN_WHEELER', 'TRAILER_22_WHEELER');

-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED');

-- CreateEnum
CREATE TYPE "GoodsCategory" AS ENUM ('GENERAL', 'TEXTILES', 'FOOD_PACKAGED', 'AGRICULTURE', 'ELECTRONICS', 'FURNITURE', 'BUILDING_MATERIALS', 'MACHINERY_PARTS', 'OTHER');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "role" "Role" NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(13) NOT NULL,
    "email" VARCHAR(254),
    "password_hash" VARCHAR(100) NOT NULL,
    "business_name" VARCHAR(120),
    "home_city_id" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cities" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "name_ur" VARCHAR(60) NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "province" "Province" NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trips" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "carrier_id" UUID NOT NULL,
    "truck_type" "TruckType" NOT NULL,
    "truck_reg_no" VARCHAR(20) NOT NULL,
    "departure_date" DATE NOT NULL,
    "capacity_kg" INTEGER NOT NULL,
    "booked_kg" INTEGER NOT NULL DEFAULT 0,
    "rate_per_kg_paisa" INTEGER NOT NULL,
    "status" "TripStatus" NOT NULL DEFAULT 'OPEN',
    "driver_name" VARCHAR(100),
    "driver_phone" VARCHAR(13),
    "notes" VARCHAR(500),
    "cancel_reason" VARCHAR(300),
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_stops" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "trip_id" UUID NOT NULL,
    "city_id" INTEGER NOT NULL,
    "seq" SMALLINT NOT NULL,

    CONSTRAINT "trip_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reference_code" VARCHAR(12) NOT NULL,
    "trip_id" UUID NOT NULL,
    "shipper_id" UUID NOT NULL,
    "pickup_stop_id" UUID NOT NULL,
    "drop_stop_id" UUID NOT NULL,
    "weight_kg" INTEGER NOT NULL,
    "goods_category" "GoodsCategory" NOT NULL,
    "goods_description" VARCHAR(200) NOT NULL,
    "pickup_address" VARCHAR(200) NOT NULL,
    "drop_address" VARCHAR(200) NOT NULL,
    "receiver_name" VARCHAR(100) NOT NULL,
    "receiver_phone" VARCHAR(13) NOT NULL,
    "notes" VARCHAR(500),
    "status" "ShipmentStatus" NOT NULL DEFAULT 'REQUESTED',
    "distance_km" INTEGER NOT NULL,
    "rate_per_kg_paisa" INTEGER NOT NULL,
    "freight_paisa" INTEGER NOT NULL,
    "commission_bps" INTEGER NOT NULL,
    "commission_paisa" INTEGER NOT NULL,
    "carrier_payout_paisa" INTEGER NOT NULL,
    "full_truck_estimate_paisa" INTEGER NOT NULL,
    "otp_code" CHAR(6),
    "otp_failed_attempts" SMALLINT NOT NULL DEFAULT 0,
    "tracking_token" VARCHAR(43),
    "status_reason" VARCHAR(300),
    "accepted_at" TIMESTAMPTZ(6),
    "picked_up_at" TIMESTAMPTZ(6),
    "in_transit_at" TIMESTAMPTZ(6),
    "delivered_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shipment_id" UUID NOT NULL,
    "from_status" "ShipmentStatus",
    "to_status" "ShipmentStatus" NOT NULL,
    "actor_id" UUID,
    "note" VARCHAR(300),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_check_ins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "trip_id" UUID NOT NULL,
    "city_id" INTEGER NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "note" VARCHAR(280),
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trip_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_proofs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "shipment_id" UUID NOT NULL,
    "photo" BYTEA NOT NULL,
    "mime_type" VARCHAR(20) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_proofs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "cities_name_key" ON "cities"("name");

-- CreateIndex
CREATE UNIQUE INDEX "cities_slug_key" ON "cities"("slug");

-- CreateIndex
CREATE INDEX "trips_status_departure_date_idx" ON "trips"("status", "departure_date");

-- CreateIndex
CREATE INDEX "trips_carrier_id_departure_date_idx" ON "trips"("carrier_id", "departure_date" DESC);

-- CreateIndex
CREATE INDEX "trip_stops_city_id_trip_id_seq_idx" ON "trip_stops"("city_id", "trip_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "trip_stops_trip_id_seq_key" ON "trip_stops"("trip_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "trip_stops_trip_id_city_id_key" ON "trip_stops"("trip_id", "city_id");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_reference_code_key" ON "shipments"("reference_code");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_tracking_token_key" ON "shipments"("tracking_token");

-- CreateIndex
CREATE INDEX "shipments_trip_id_status_idx" ON "shipments"("trip_id", "status");

-- CreateIndex
CREATE INDEX "shipments_shipper_id_created_at_idx" ON "shipments"("shipper_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "shipment_events_shipment_id_created_at_idx" ON "shipment_events"("shipment_id", "created_at");

-- CreateIndex
CREATE INDEX "trip_check_ins_trip_id_created_at_idx" ON "trip_check_ins"("trip_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "delivery_proofs_shipment_id_key" ON "delivery_proofs"("shipment_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_home_city_id_fkey" FOREIGN KEY ("home_city_id") REFERENCES "cities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_carrier_id_fkey" FOREIGN KEY ("carrier_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_stops" ADD CONSTRAINT "trip_stops_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_stops" ADD CONSTRAINT "trip_stops_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_shipper_id_fkey" FOREIGN KEY ("shipper_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_pickup_stop_id_fkey" FOREIGN KEY ("pickup_stop_id") REFERENCES "trip_stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_drop_stop_id_fkey" FOREIGN KEY ("drop_stop_id") REFERENCES "trip_stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_events" ADD CONSTRAINT "shipment_events_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_events" ADD CONSTRAINT "shipment_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_check_ins" ADD CONSTRAINT "trip_check_ins_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_check_ins" ADD CONSTRAINT "trip_check_ins_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_check_ins" ADD CONSTRAINT "trip_check_ins_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_proofs" ADD CONSTRAINT "delivery_proofs_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_proofs" ADD CONSTRAINT "delivery_proofs_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ===== Hand-written constraints (DATABASE_DESIGN.md §5–6) =====
ALTER TABLE "users" ADD CONSTRAINT "users_phone_format" CHECK ("phone" ~ '^\+923[0-9]{9}$');
ALTER TABLE "trips" ADD CONSTRAINT "trips_booked_within_capacity" CHECK ("booked_kg" >= 0 AND "booked_kg" <= "capacity_kg");
ALTER TABLE "trips" ADD CONSTRAINT "trips_capacity_range" CHECK ("capacity_kg" BETWEEN 100 AND 60000);
ALTER TABLE "trips" ADD CONSTRAINT "trips_rate_range" CHECK ("rate_per_kg_paisa" BETWEEN 100 AND 100000);
ALTER TABLE "trip_stops" ADD CONSTRAINT "trip_stops_seq_nonneg" CHECK ("seq" >= 0);
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_weight_positive" CHECK ("weight_kg" > 0);
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_receiver_phone_format" CHECK ("receiver_phone" ~ '^\+923[0-9]{9}$');
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_money_nonneg" CHECK ("rate_per_kg_paisa" >= 0 AND "freight_paisa" >= 0 AND "commission_bps" >= 0 AND "commission_paisa" >= 0 AND "carrier_payout_paisa" >= 0 AND "full_truck_estimate_paisa" >= 0);
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_pricing_consistent" CHECK ("freight_paisa" = "commission_paisa" + "carrier_payout_paisa");
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_otp_attempts_range" CHECK ("otp_failed_attempts" BETWEEN 0 AND 5);
ALTER TABLE "trip_check_ins" ADD CONSTRAINT "trip_check_ins_pk_bbox" CHECK (("latitude" IS NULL OR "latitude" BETWEEN 23 AND 38) AND ("longitude" IS NULL OR "longitude" BETWEEN 60 AND 78));
ALTER TABLE "delivery_proofs" ADD CONSTRAINT "delivery_proofs_mime" CHECK ("mime_type" IN ('image/jpeg','image/png','image/webp'));
ALTER TABLE "delivery_proofs" ADD CONSTRAINT "delivery_proofs_size" CHECK ("size_bytes" BETWEEN 1 AND 1048576);

-- One active (REQUESTED/ACCEPTED) shipment per shipper per trip
CREATE UNIQUE INDEX "shipments_one_active_per_shipper_trip" ON "shipments" ("trip_id", "shipper_id") WHERE "status" IN ('REQUESTED', 'ACCEPTED');
