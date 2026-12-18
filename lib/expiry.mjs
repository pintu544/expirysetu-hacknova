export const BUCKETS = ["expired", "days30", "days60", "days90", "later"];

function toUtcDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? null
    : date;
}

export function daysUntilExpiry(expiryDate, referenceDate) {
  const expiry = toUtcDay(expiryDate);
  const reference = toUtcDay(referenceDate);
  if (!expiry || !reference) throw new RangeError("Dates must be valid YYYY-MM-DD calendar dates.");
  return Math.floor((expiry.getTime() - reference.getTime()) / 86_400_000);
}

export function addCalendarDays(referenceDate, offsetDays) {
  const reference = toUtcDay(referenceDate);
  if (!reference || !Number.isInteger(offsetDays)) {
    throw new RangeError("A valid YYYY-MM-DD date and integer day offset are required.");
  }
  reference.setUTCDate(reference.getUTCDate() + offsetDays);
  return reference.toISOString().slice(0, 10);
}

export function isValidQuantity(quantity) {
  return Number.isInteger(quantity) && quantity > 0;
}

export function expiryBucket(batch, referenceDate) {
  const days = daysUntilExpiry(batch.expiryDate, referenceDate);
  if (days < 0) return "expired";
  if (days <= 30) return "days30";
  if (days <= 60) return "days60";
  if (days <= 90) return "days90";
  return "later";
}

export function isReviewBatch(batch, referenceDate) {
  return ["expired", "days30"].includes(expiryBucket(batch, referenceDate));
}

export function valueAtRisk(batches, referenceDate, maxDays = 90) {
  if (!Number.isInteger(maxDays) || maxDays < 0) throw new RangeError("maxDays must be a non-negative integer.");
  return batches.reduce((total, batch) => {
    const days = daysUntilExpiry(batch.expiryDate, referenceDate);
    if (days > maxDays || !Number.isFinite(batch.quantity) || !Number.isFinite(batch.unitCost)) return total;
    return total + Math.max(0, batch.quantity) * Math.max(0, batch.unitCost);
  }, 0);
}

export function allowedActions(batch, referenceDate) {
  if (expiryBucket(batch, referenceDate) === "expired") return ["quarantine"];
  return batch.discountPermitted === true
    ? ["return", "transfer", "discount"]
    : ["return", "transfer"];
}

export function filterBatches(batches, { referenceDate, bucket = "all", query = "" }) {
  const normalizedQuery = query.trim().toLocaleLowerCase("en-IN");
  return batches.filter((batch) => {
    const batchBucket = expiryBucket(batch, referenceDate);
    const matchesBucket = bucket === "all"
      || (bucket === "review" && isReviewBatch(batch, referenceDate))
      || batchBucket === bucket;
    const searchable = `${batch.medicine} ${batch.brand ?? ""} ${batch.batch}`.toLocaleLowerCase("en-IN");
    return matchesBucket && (!normalizedQuery || searchable.includes(normalizedQuery));
  });
}
