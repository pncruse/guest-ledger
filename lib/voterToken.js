// A per-browser anonymous token used only to stop one visitor from
// confirming the same guest more than once. It's not tied to any
// personal info — just a random ID stashed in localStorage.
export function getVoterToken() {
  if (typeof window === "undefined") return null;

  const key = "guest-ledger-voter-token";
  let token = window.localStorage.getItem(key);

  if (!token) {
    token =
      crypto.randomUUID?.() ??
      `voter-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(key, token);
  }

  return token;
}

// Tracks which guest IDs this browser has already voted for, purely
// so the UI can show "You confirmed this" instead of an active button.
export function getConfirmedGuestIds() {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem("guest-ledger-confirmed-ids");
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function markGuestConfirmedLocally(guestId) {
  if (typeof window === "undefined") return;
  const ids = getConfirmedGuestIds();
  ids.add(guestId);
  window.localStorage.setItem(
    "guest-ledger-confirmed-ids",
    JSON.stringify([...ids])
  );
}

// Same pattern as above, but for guests this browser has flagged,
// so the UI can swap the button for "You flagged this" instead of
// letting someone try to submit a second flag that the DB would
// reject anyway.
export function getFlaggedGuestIds() {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem("guest-ledger-flagged-ids");
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function markGuestFlaggedLocally(guestId) {
  if (typeof window === "undefined") return;
  const ids = getFlaggedGuestIds();
  ids.add(guestId);
  window.localStorage.setItem(
    "guest-ledger-flagged-ids",
    JSON.stringify([...ids])
  );
}
