import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarDays, allowedActions, daysUntilExpiry, expiryBucket, filterBatches, isReviewBatch, isValidQuantity, valueAtRisk } from "../lib/expiry.mjs";

const referenceDate = "2026-12-18";
const batch = (id, expiryDate, quantity = 1, unitCost = 10) => ({ id, medicine: `Medicine ${id}`, brand: "Test", batch: id, expiryDate, quantity, unitCost });

test("uses calendar days and assigns all expiry boundaries", () => {
  assert.equal(daysUntilExpiry("2026-12-18", referenceDate), 0);
  assert.equal(expiryBucket(batch("old", "2026-12-17"), referenceDate), "expired");
  assert.equal(expiryBucket(batch("today", "2026-12-18"), referenceDate), "days30");
  assert.equal(expiryBucket(batch("30", "2027-01-17"), referenceDate), "days30");
  assert.equal(expiryBucket(batch("31", "2027-01-18"), referenceDate), "days60");
  assert.equal(expiryBucket(batch("60", "2027-02-16"), referenceDate), "days60");
  assert.equal(expiryBucket(batch("61", "2027-02-17"), referenceDate), "days90");
  assert.equal(expiryBucket(batch("90", "2027-03-18"), referenceDate), "days90");
  assert.equal(expiryBucket(batch("91", "2027-03-19"), referenceDate), "later");
});

test("rejects malformed calendar dates instead of silently shifting them", () => {
  assert.throws(() => daysUntilExpiry("2027-02-30", referenceDate), RangeError);
  assert.throws(() => daysUntilExpiry("2027/02/01", referenceDate), RangeError);
});

test("builds relative fixture dates from a reference calendar day", () => {
  assert.equal(addCalendarDays(referenceDate, -1), "2026-12-17");
  assert.equal(addCalendarDays(referenceDate, 15), "2027-01-02");
  assert.throws(() => addCalendarDays("2027-02-30", 1), RangeError);
  assert.throws(() => addCalendarDays(referenceDate, 1.5), RangeError);
});

test("accepts only positive integer stock quantities", () => {
  assert.equal(isValidQuantity(1), true);
  assert.equal(isValidQuantity(12), true);
  assert.equal(isValidQuantity(1.5), false);
  assert.equal(isValidQuantity(0), false);
  assert.equal(isValidQuantity(-1), false);
  assert.equal(isValidQuantity(Number.NaN), false);
});

test("sums only remaining inventory due within 90 days, including expired stock", () => {
  const rows = [
    batch("expired", "2026-12-17", 2, 5),
    batch("due", "2027-03-18", 3, 10),
    batch("later", "2027-03-19", 99, 10),
    batch("negative", "2027-01-01", -3, 50),
  ];
  assert.equal(valueAtRisk(rows, referenceDate), 40);
  assert.equal(valueAtRisk(rows, referenceDate, 0), 10);
  assert.throws(() => valueAtRisk(rows, referenceDate, -1), RangeError);
});

test("expired batches have quarantine as their only action", () => {
  assert.deepEqual(allowedActions(batch("expired", "2026-12-17"), referenceDate), ["quarantine"]);
  assert.deepEqual(allowedActions(batch("due", "2027-01-17"), referenceDate), ["return", "transfer"]);
  assert.deepEqual(allowedActions({ ...batch("permitted", "2027-01-17"), discountPermitted: true }, referenceDate), ["return", "transfer", "discount"]);
  assert.deepEqual(allowedActions({ ...batch("expired-permitted", "2026-12-17"), discountPermitted: true }, referenceDate), ["quarantine"]);
});

test("filters by bucket and case-insensitive medicine, brand, or batch search", () => {
  const rows = [batch("A-1", "2026-12-17"), { ...batch("B-2", "2027-01-17"), medicine: "ORS sachet", brand: "Electral" }];
  assert.deepEqual(filterBatches(rows, { referenceDate, bucket: "expired" }).map((row) => row.id), ["A-1"]);
  assert.equal(rows.filter((row) => isReviewBatch(row, referenceDate)).length, 2);
  assert.deepEqual(filterBatches(rows, { referenceDate, bucket: "review" }).map((row) => row.id), ["A-1", "B-2"]);
  assert.deepEqual(filterBatches(rows, { referenceDate, query: "ELECTRAL" }).map((row) => row.id), ["B-2"]);
});
