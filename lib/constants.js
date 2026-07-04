export const CATEGORIES = [
  "Wedding Party",
  "NFL — Chiefs Circle",
  "NFL — Other",
  "Music",
  "Film & TV",
  "Models",
  "Sports — Other",
  "Executives",
  "Family & Friends",
  "Other",
];

// Number of distinct confirmations a guest needs before flipping
// from "Unconfirmed" to "Confirmed". Change this in one place.
export const CONFIRM_THRESHOLD = 3;

// Number of distinct flags before a guest is shown with a public
// "Disputed" banner. This takes visual priority over Confirmed —
// a guest can be both, and the dispute is what's surfaced.
export const DISPUTE_THRESHOLD = 3;

export const FLAG_REASONS = [
  { value: "not_at_wedding", label: "Wasn't at the wedding" },
  { value: "duplicate", label: "Duplicate of another entry" },
  { value: "wrong_info", label: "Wrong name, photo, or details" },
  { value: "other", label: "Other" },
];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
