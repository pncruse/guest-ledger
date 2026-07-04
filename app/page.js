"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import {
  CATEGORIES,
  CONFIRM_THRESHOLD,
  DISPUTE_THRESHOLD,
  FLAG_REASONS,
  MAX_IMAGE_BYTES,
} from "../lib/constants";
import {
  getVoterToken,
  getConfirmedGuestIds,
  markGuestConfirmedLocally,
  getFlaggedGuestIds,
  markGuestFlaggedLocally,
} from "../lib/voterToken";

export default function Home() {
  const [guests, setGuests] = useState([]);
  const [flagNotesByGuest, setFlagNotesByGuest] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  const [confirmedLocally, setConfirmedLocally] = useState(new Set());
  const [flaggedLocally, setFlaggedLocally] = useState(new Set());

  // form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [note, setNote] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setConfirmedLocally(getConfirmedGuestIds());
    setFlaggedLocally(getFlaggedGuestIds());
    loadGuests();

    // Live updates: if someone else adds, confirms, or flags a guest,
    // everyone watching the page sees it without refreshing.
    const channel = supabase
      .channel("guests-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "guests" },
        () => loadGuests()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadGuests() {
    const [{ data: guestData, error: guestError }, { data: notesData, error: notesError }] =
      await Promise.all([
        supabase.from("guests").select("*").order("created_at", { ascending: true }),
        supabase.from("flag_notes").select("*").order("created_at", { ascending: false }),
      ]);

    if (guestError) {
      console.error(guestError);
      showToast("Couldn't load the ledger — check your Supabase setup.");
    } else {
      setGuests(guestData ?? []);
    }

    if (notesError) {
      console.error(notesError);
    } else {
      const grouped = {};
      (notesData ?? []).forEach((n) => {
        if (!grouped[n.guest_id]) grouped[n.guest_id] = [];
        grouped[n.guest_id].push(n);
      });
      setFlagNotesByGuest(grouped);
    }

    setLoading(false);
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) {
      setImageFile(null);
      setImagePreview(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      showToast("Please choose an image file.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast("Image is too large — please keep it under 5MB.");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const alreadyExists = guests.some(
      (g) => g.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (alreadyExists) {
      showToast(`${trimmedName} is already on the ledger.`);
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl = null;

      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("guest-photos")
          .upload(path, imageFile, { cacheControl: "3600", upsert: false });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("guest-photos")
          .getPublicUrl(path);

        imageUrl = publicUrlData.publicUrl;
      }

      const { error: insertError } = await supabase.from("guests").insert({
        name: trimmedName,
        category,
        note: note.trim() || null,
        image_url: imageUrl,
      });

      if (insertError) throw insertError;

      showToast(`${trimmedName} added — ask others to confirm them!`);
      setName("");
      setNote("");
      setImageFile(null);
      setImagePreview(null);
      loadGuests();
    } catch (err) {
      console.error(err);
      showToast("Something went wrong adding that guest. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirm(guestId) {
    const voterToken = getVoterToken();

    const { data, error } = await supabase.rpc("confirm_guest", {
      p_guest_id: guestId,
      p_voter_token: voterToken,
    });

    if (error) {
      if (error.code === "23505") {
        showToast("You've already confirmed this guest.");
      } else {
        console.error(error);
        showToast("Couldn't record your confirmation. Please try again.");
      }
      return;
    }

    markGuestConfirmedLocally(guestId);
    setConfirmedLocally((prev) => new Set(prev).add(guestId));

    const row = data?.[0];
    if (row?.status === "confirmed") {
      showToast("This guest is now marked Confirmed!");
    } else {
      showToast("Confirmation recorded — thank you!");
    }
    loadGuests();
  }

  async function handleFlag(guestId, reason, flagNote) {
    const voterToken = getVoterToken();

    const { error } = await supabase.rpc("flag_guest", {
      p_guest_id: guestId,
      p_voter_token: voterToken,
      p_reason: reason,
      p_note: flagNote?.trim() || null,
    });

    if (error) {
      if (error.code === "23505") {
        showToast("You've already flagged this guest.");
      } else {
        console.error(error);
        showToast("Couldn't record your flag. Please try again.");
      }
      return;
    }

    markGuestFlaggedLocally(guestId);
    setFlaggedLocally((prev) => new Set(prev).add(guestId));
    showToast("Flag recorded — thanks for helping keep this accurate.");
    loadGuests();
  }

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      const matchesCat = activeCategory === "All" || g.category === activeCategory;
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        (g.note && g.note.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [guests, activeCategory, search]);

  const categoriesToShow =
    activeCategory === "All"
      ? CATEGORIES.filter((c) => filteredGuests.some((g) => g.category === c))
      : [activeCategory];

  const categoryCount = new Set(guests.map((g) => g.category)).size;
  const confirmedCount = guests.filter((g) => g.status === "confirmed").length;
  const disputedCount = guests.filter((g) => g.flags >= DISPUTE_THRESHOLD).length;

  return (
    <>
      <div className="marquee-wrap">
        <div className="marquee">
          {Array(4)
            .fill(null)
            .map((_, i) => (
              <span key={i}>
                JUST&amp;T MARRIED
                <span style={{ margin: "0 1.5em" }}>·</span>
                MADISON SQUARE GARDEN · JULY 3, 2026
              </span>
            ))}
        </div>
      </div>

      <header className="hero">
        <div className="eyebrow">The Wedding of the Decade</div>
        <h1>
          Taylor &amp; Travis
          <br />
          <em>Guest Ledger</em>
        </h1>
        <p className="subtitle">
          A living, community-verified record of everyone reported at the
          ceremony. Add a name, confirm one you recognize, or flag one that
          doesn't look right.
        </p>
        <div className="venue-line">
          Officiated by Adam Sandler · Best Man Jason Kelce · Man of Honor
          Austin Swift
        </div>
      </header>

      <div className="stats-bar">
        <div className="stat">
          <div className="num">{guests.length}</div>
          <div className="lbl">Guests logged</div>
        </div>
        <div className="stat">
          <div className="num">{confirmedCount}</div>
          <div className="lbl">Confirmed</div>
        </div>
        <div className="stat">
          <div className="num">{disputedCount}</div>
          <div className="lbl">Disputed</div>
        </div>
        <div className="stat">
          <div className="num">{categoryCount}</div>
          <div className="lbl">Categories</div>
        </div>
      </div>

      <main>
        {loading ? (
          <div className="loading">Opening the ledger…</div>
        ) : (
          <>
            <div className="controls">
              <input
                type="text"
                id="search"
                placeholder="Search the guest list…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="chip-row">
              {["All", ...CATEGORIES].map((c) => (
                <button
                  key={c}
                  className={`chip ${activeCategory === c ? "active" : ""}`}
                  onClick={() => setActiveCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            {filteredGuests.length === 0 ? (
              <div className="empty-note">
                No guests match — be the first to add one below.
              </div>
            ) : (
              categoriesToShow.map((cat) => {
                const guestsInCat = filteredGuests.filter(
                  (g) => g.category === cat
                );
                if (guestsInCat.length === 0) return null;
                return (
                  <div className="category-block" key={cat}>
                    <div className="category-header">
                      <h2>{cat}</h2>
                      <span className="count">
                        {guestsInCat.length} guest
                        {guestsInCat.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="guest-grid">
                      {guestsInCat.map((g) => (
                        <GuestCard
                          key={g.id}
                          guest={g}
                          notes={flagNotesByGuest[g.id] ?? []}
                          hasConfirmed={confirmedLocally.has(g.id)}
                          hasFlagged={flaggedLocally.has(g.id)}
                          onConfirm={() => handleConfirm(g.id)}
                          onFlag={(reason, flagNote) =>
                            handleFlag(g.id, reason, flagNote)
                          }
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}

            <div className="add-guest-section">
              <div className="eyebrow">Add To The Ledger</div>
              <h2 className="add-title">Know someone who was there?</h2>
              <p className="add-desc">
                Add their name, and optionally a photo. New entries start as{" "}
                <strong>Unconfirmed</strong> until {CONFIRM_THRESHOLD} other
                visitors vouch for them. If {DISPUTE_THRESHOLD} people flag an
                entry instead, it's marked <strong>Disputed</strong> for
                everyone to see — that's what keeps this list honest.
              </p>
              <form className="add-form" onSubmit={handleSubmit}>
                <div className="full">
                  <label htmlFor="nameInput">Guest name</label>
                  <input
                    type="text"
                    id="nameInput"
                    placeholder="e.g. Jane Doe"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="categoryInput">Category</label>
                  <select
                    id="categoryInput"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="noteInput">Note (optional)</label>
                  <input
                    type="text"
                    id="noteInput"
                    placeholder="e.g. arrived with..."
                    maxLength={90}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <div className="full">
                  <label htmlFor="photoInput">Photo (optional)</label>
                  <div className="file-input-wrap">
                    <input
                      type="file"
                      id="photoInput"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                    {imagePreview && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="image-preview"
                      />
                    )}
                  </div>
                </div>
                <div className="full">
                  <button type="submit" className="submit-btn" disabled={submitting}>
                    {submitting ? "Adding…" : "Add to the Ledger"}
                  </button>
                </div>
              </form>
            </div>

            <p className="disclaimer">
              This page is unofficial and community-maintained — not
              affiliated with Taylor Swift, Travis Kelce, or their
              representatives. Guests start Unconfirmed and only display as
              Confirmed once {CONFIRM_THRESHOLD} separate visitors vouch for
              them. Any entry flagged by {DISPUTE_THRESHOLD} or more visitors
              is marked Disputed, with the reasons shown publicly — treat
              unconfirmed or disputed entries as unverified claims.
            </p>
          </>
        )}
      </main>

      <div className={`toast ${toast ? "show" : ""}`}>{toast}</div>
    </>
  );
}

function GuestCard({ guest, notes, hasConfirmed, hasFlagged, onConfirm, onFlag }) {
  const [flagFormOpen, setFlagFormOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [reason, setReason] = useState(FLAG_REASONS[0].value);
  const [flagNote, setFlagNote] = useState("");

  const isConfirmed = guest.status === "confirmed";
  const isDisputed = guest.flags >= DISPUTE_THRESHOLD;
  const initial = guest.name.trim().charAt(0).toUpperCase();

  function submitFlag(e) {
    e.preventDefault();
    onFlag(reason, flagNote);
    setFlagFormOpen(false);
    setFlagNote("");
  }

  return (
    <div className={`guest-card ${isDisputed ? "guest-card-disputed" : ""}`}>
      {guest.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={guest.image_url} alt={guest.name} className="guest-photo" />
      ) : (
        <div className="guest-photo-placeholder">{initial}</div>
      )}
      <div className="guest-card-body">
        <div className="guest-name-row">
          <span className="guest-name">{guest.name}</span>
          {isDisputed ? (
            <span className="badge-disputed">⚠ Disputed</span>
          ) : isConfirmed ? (
            <span className="badge-confirmed">✓ Confirmed</span>
          ) : (
            <span className="badge-unconfirmed">Unconfirmed</span>
          )}
        </div>
        {guest.note && <div className="guest-note">{guest.note}</div>}

        <div className="confirm-row">
          <button
            className="confirm-btn"
            onClick={onConfirm}
            disabled={hasConfirmed || isConfirmed}
          >
            {hasConfirmed
              ? "You confirmed this"
              : isConfirmed
              ? "Confirmed"
              : "Confirm"}
          </button>
          <span className="confirm-count">
            {guest.confirmations}/{CONFIRM_THRESHOLD}
          </span>

          <button
            className="flag-btn"
            onClick={() => setFlagFormOpen((v) => !v)}
            disabled={hasFlagged}
          >
            {hasFlagged ? "You flagged this" : "Flag"}
          </button>
          {guest.flags > 0 && (
            <span className="flag-count">{guest.flags} flagged</span>
          )}
        </div>

        {flagFormOpen && (
          <form className="flag-form" onSubmit={submitFlag}>
            <label>Why are you flagging this entry?</label>
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {FLAG_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Add a note (optional) — e.g. a source"
              maxLength={200}
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
            />
            <div className="flag-form-actions">
              <button type="submit" className="flag-submit-btn">
                Submit flag
              </button>
              <button
                type="button"
                className="flag-cancel-btn"
                onClick={() => setFlagFormOpen(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {notes.length > 0 && (
          <div className="notes-toggle-wrap">
            <button
              className="notes-toggle-btn"
              onClick={() => setNotesOpen((v) => !v)}
            >
              {notesOpen ? "Hide" : "View"} {notes.length} community note
              {notes.length !== 1 ? "s" : ""}
            </button>
            {notesOpen && (
              <ul className="notes-list">
                {notes.map((n, i) => (
                  <li key={i}>
                    <span className="note-reason">
                      {FLAG_REASONS.find((r) => r.value === n.reason)?.label ??
                        n.reason}
                    </span>
                    {n.note && <span className="note-text">— {n.note}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
