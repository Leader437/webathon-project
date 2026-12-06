-- 1. More cities on the route pickers (additive; existing rows untouched).
INSERT INTO "cities" ("name", "name_ur", "slug", "province", "latitude", "longitude") VALUES
  ('Thatta', 'ٹھٹہ', 'thatta', 'SINDH', 24.746100, 67.923500),
  ('Badin', 'بدین', 'badin', 'SINDH', 24.655900, 68.837000),
  ('Mirpur Khas', 'میرپور خاص', 'mirpur-khas', 'SINDH', 25.527600, 69.011100),
  ('Tando Adam', 'ٹنڈو آدم', 'tando-adam', 'SINDH', 25.768000, 68.660000),
  ('Sanghar', 'سانگھڑ', 'sanghar', 'SINDH', 26.046400, 68.948100),
  ('Dadu', 'دادو', 'dadu', 'SINDH', 26.731900, 67.775000),
  ('Khairpur', 'خیرپور', 'khairpur', 'SINDH', 27.529500, 68.759200),
  ('Shikarpur', 'شکارپور', 'shikarpur', 'SINDH', 27.955600, 68.638200),
  ('Jacobabad', 'جیکب آباد', 'jacobabad', 'SINDH', 28.276900, 68.451400),
  ('Ghotki', 'گھوٹکی', 'ghotki', 'SINDH', 28.006000, 69.315000),
  ('Khanpur', 'خانپور', 'khanpur', 'PUNJAB', 28.647100, 70.656000),
  ('Rajanpur', 'راجن پور', 'rajanpur', 'PUNJAB', 29.104400, 70.330100),
  ('Bahawalnagar', 'بہاولنگر', 'bahawalnagar', 'PUNJAB', 29.998700, 73.253600),
  ('Vehari', 'وہاڑی', 'vehari', 'PUNJAB', 30.044500, 72.355600),
  ('Muzaffargarh', 'مظفر گڑھ', 'muzaffargarh', 'PUNJAB', 30.073600, 71.180500),
  ('Khanewal', 'خانیوال', 'khanewal', 'PUNJAB', 30.301700, 71.932100),
  ('Pakpattan', 'پاکپتن', 'pakpattan', 'PUNJAB', 30.343600, 73.387000),
  ('Layyah', 'لیہ', 'layyah', 'PUNJAB', 30.969300, 70.942800),
  ('Toba Tek Singh', 'ٹوبہ ٹیک سنگھ', 'toba-tek-singh', 'PUNJAB', 30.970900, 72.482600),
  ('Kasur', 'قصور', 'kasur', 'PUNJAB', 31.118700, 74.450700),
  ('Bhakkar', 'بھکر', 'bhakkar', 'PUNJAB', 31.633300, 71.066700),
  ('Sheikhupura', 'شیخوپورہ', 'sheikhupura', 'PUNJAB', 31.713100, 73.978300),
  ('Chiniot', 'چنیوٹ', 'chiniot', 'PUNJAB', 31.720000, 72.978900),
  ('Hafizabad', 'حافظ آباد', 'hafizabad', 'PUNJAB', 32.071200, 73.688000),
  ('Narowal', 'نارووال', 'narowal', 'PUNJAB', 32.101400, 74.880000),
  ('Mianwali', 'میانوالی', 'mianwali', 'PUNJAB', 32.583900, 71.537000),
  ('Mandi Bahauddin', 'منڈی بہاؤالدین', 'mandi-bahauddin', 'PUNJAB', 32.586100, 73.491700),
  ('Chakwal', 'چکوال', 'chakwal', 'PUNJAB', 32.932800, 72.863000),
  ('Attock', 'اٹک', 'attock', 'PUNJAB', 33.766000, 72.360900),
  ('Bannu', 'بنوں', 'bannu', 'KHYBER_PAKHTUNKHWA', 32.988900, 70.605600),
  ('Kohat', 'کوہاٹ', 'kohat', 'KHYBER_PAKHTUNKHWA', 33.586900, 71.442900),
  ('Haripur', 'ہری پور', 'haripur', 'KHYBER_PAKHTUNKHWA', 33.994600, 72.910600),
  ('Nowshera', 'نوشہرہ', 'nowshera', 'KHYBER_PAKHTUNKHWA', 34.015300, 71.974700),
  ('Swabi', 'صوابی', 'swabi', 'KHYBER_PAKHTUNKHWA', 34.120100, 72.470000),
  ('Charsadda', 'چارسدہ', 'charsadda', 'KHYBER_PAKHTUNKHWA', 34.145300, 71.730800),
  ('Abbottabad', 'ایبٹ آباد', 'abbottabad', 'KHYBER_PAKHTUNKHWA', 34.168800, 73.221500),
  ('Mansehra', 'مانسہرہ', 'mansehra', 'KHYBER_PAKHTUNKHWA', 34.330200, 73.196800),
  ('Mingora', 'مینگورہ', 'mingora', 'KHYBER_PAKHTUNKHWA', 34.771700, 72.360000),
  ('Hub', 'حب', 'hub', 'BALOCHISTAN', 25.049000, 66.882000),
  ('Gwadar', 'گوادر', 'gwadar', 'BALOCHISTAN', 25.126400, 62.322500),
  ('Turbat', 'تربت', 'turbat', 'BALOCHISTAN', 26.003100, 63.054400),
  ('Khuzdar', 'خضدار', 'khuzdar', 'BALOCHISTAN', 27.800000, 66.616700),
  ('Sibi', 'سبی', 'sibi', 'BALOCHISTAN', 29.543000, 67.877300),
  ('Loralai', 'لورالائی', 'loralai', 'BALOCHISTAN', 30.370500, 68.598000),
  ('Chaman', 'چمن', 'chaman', 'BALOCHISTAN', 30.921000, 66.459700),
  ('Zhob', 'ژوب', 'zhob', 'BALOCHISTAN', 31.341700, 69.448600),
  ('Gilgit', 'گلگت', 'gilgit', 'GILGIT_BALTISTAN', 35.920800, 74.308000),
  ('Skardu', 'سکردو', 'skardu', 'GILGIT_BALTISTAN', 35.297100, 75.633300),
  ('Mirpur', 'میرپور', 'mirpur', 'AZAD_KASHMIR', 33.147800, 73.751700),
  ('Kotli', 'کوٹلی', 'kotli', 'AZAD_KASHMIR', 33.515600, 73.901900),
  ('Muzaffarabad', 'مظفرآباد', 'muzaffarabad', 'AZAD_KASHMIR', 34.370000, 73.471100)
ON CONFLICT DO NOTHING;

-- 2. Direct bookings: a carrier can book space for an off-platform customer.
--    Such shipments have no shipper account, only the party's name and phone.
ALTER TABLE "shipments" ALTER COLUMN "shipper_id" DROP NOT NULL;
ALTER TABLE "shipments" ADD COLUMN "party_name" VARCHAR(100);
ALTER TABLE "shipments" ADD COLUMN "party_phone" VARCHAR(13);
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_shipper_or_party_chk"
  CHECK ("shipper_id" IS NOT NULL OR ("party_name" IS NOT NULL AND "party_phone" IS NOT NULL));

-- 3. Timed delivery-code lockout (30 minutes after the 5th wrong code).
ALTER TABLE "shipments" ADD COLUMN "otp_locked_until" TIMESTAMPTZ(6);
-- Shipments locked under the old permanent rule: treat the lock as just expired,
-- so the next code entered starts a fresh count of 5.
UPDATE "shipments" SET "otp_locked_until" = now()
 WHERE "otp_failed_attempts" >= 5 AND "otp_locked_until" IS NULL;

-- 4. In-app notifications (shipper alert when a delivery code gets locked).
CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "shipment_id" UUID,
    "kind" VARCHAR(30) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(300) NOT NULL,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_shipment_id_fkey"
  FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
