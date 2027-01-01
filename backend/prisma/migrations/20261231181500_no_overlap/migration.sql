-- Database-level protection against double-booking a stylist.
-- btree_gist allows combining UUID equality with tstzrange overlap exclusion.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "AppointmentItem"
  ADD CONSTRAINT "appointment_item_no_overlap"
  EXCLUDE USING gist (
    "staffProfileId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  )
  WHERE ("status" NOT IN ('CANCELLED', 'NO_SHOW'));

-- Integrity checks for appointment time ranges and inventory quantities.
ALTER TABLE "AppointmentItem"
  ADD CONSTRAINT "appointment_item_valid_range" CHECK ("endAt" > "startAt");

ALTER TABLE "Appointment"
  ADD CONSTRAINT "appointment_valid_range" CHECK ("endAt" > "startAt");

ALTER TABLE "Product"
  ADD CONSTRAINT "product_non_negative_quantity" CHECK ("quantity" >= 0);

ALTER TABLE "Review"
  ADD CONSTRAINT "review_rating_range" CHECK ("rating" >= 1 AND "rating" <= 5);
