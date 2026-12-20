import { useEffect, useMemo, useState } from "preact/hooks";
import { useLocation } from "preact-iso";
import { MEDICINE_CATEGORIES, getCategoryLabel, watchItems } from "../lib/items";
import { createSlip } from "../lib/slips";
import { useCurrentUser } from "../lib/currentUser";
import { ItemRow } from "../components/ItemRow";
import { InstallAppButton } from "../components/InstallAppButton";

const emptyDetails = {
  groupNumber: "",
  leaderName: "",
  leaderIdNumber: "",
  instructorName: "",
};

export function Borrow() {
  const { user } = useCurrentUser();
  const { route } = useLocation();

  const [step, setStep] = useState("items"); // items -> details -> review
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [catalogFromCache, setCatalogFromCache] = useState(false);
  const offline = !isOnline || catalogFromCache;
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState({}); // { `${itemId}:${category}`: number }
  const [details, setDetails] = useState(emptyDetails);
  const [members, setMembers] = useState([{ name: "", idNumber: "" }]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    return watchItems(
      (list, metadata) => {
        setItems(list);
        setCatalogFromCache(metadata.fromCache);
        setLoading(false);
      },
      { onlyActive: true }
    );
  }, []);

  const selected = useMemo(() => {
    const list = [];
    for (const item of items) {
      const hasCategories =
        item.categories &&
        MEDICINE_CATEGORIES.some(({ key }) => item.categories[key] !== null && item.categories[key] !== undefined);
      if (hasCategories) {
        for (const { key, label } of MEDICINE_CATEGORIES) {
          if (!item.categories[key]) continue;
          const mapKey = `${item.id}:${key}`;
          const count = qty[mapKey] || 0;
          if (count > 0) {
            list.push({
              key: mapKey,
              itemId: item.id,
              category: key,
              categoryLabel: label,
              name: item.name,
              qtyRequested: count,
            });
          }
        }
      } else {
        const mapKey = `${item.id}:`;
        const count = qty[mapKey] || 0;
        if (count > 0) {
          list.push({
            key: mapKey,
            itemId: item.id,
            category: null,
            categoryLabel: "",
            name: item.name,
            qtyRequested: count,
          });
        }
      }
    }
    return list;
  }, [items, qty]);

  const totalUnits = selected.reduce((sum, s) => sum + s.qtyRequested, 0);
  const visible = items.filter((i) => {
    const q = search.toLowerCase();
    return (
      (i.name || "").toLowerCase().includes(q) ||
      (i.description || "").toLowerCase().includes(q)
    );
  });

  function setQuantity(item, category, maxQty, value) {
    const n = Math.max(0, Math.min(maxQty, Math.floor(Number(value)) || 0));
    const mapKey = `${item.id}:${category || ""}`;
    setQty((q) => ({ ...q, [mapKey]: n }));
  }

  // Shortcut so each input is one line: <input {...field("leaderName")} />
  const field = (key) => ({
    value: details[key],
    onInput: (e) => setDetails({ ...details, [key]: e.currentTarget.value }),
  });

  function updateMember(i, key, value) {
    setMembers(members.map((m, idx) => (idx === i ? { ...m, [key]: value } : m)));
  }
  const addMember = () => setMembers([...members, { name: "", idNumber: "" }]);
  const removeMember = (i) => setMembers(members.filter((_, idx) => idx !== i));

  function toDetails() {
    if (selected.length === 0) return setError("Pick at least one item.");
    setError("");
    setStep("details");
  }

  function toReview() {
    const n = Number(details.groupNumber);
    if (!Number.isInteger(n) || n <= 0) return setError("Enter a valid group number.");
    if (!details.leaderName.trim() || !details.leaderIdNumber.trim()) {
      return setError("Enter the leader's name and ID number.");
    }
    if (!details.instructorName.trim()) return setError("Enter your instructor's name.");
    setError("");
    setStep("review");
  }

  function submit() {
    if (submitting) return;
    setSubmitting(true);

    const { id, done } = createSlip({
      groupNumber: Number(details.groupNumber),
      leaderName: details.leaderName.trim(),
      leaderIdNumber: details.leaderIdNumber.trim(),
      leaderEmail: user.email,
      members: members
        .filter((m) => m.name.trim())
        .map((m) => ({ name: m.name.trim(), idNumber: m.idNumber.trim() })),
      items: selected.map((s) => ({
        itemId: s.itemId,
        ...(s.category ? { category: s.category } : {}),
        name: s.name,
        qtyRequested: s.qtyRequested,
        qtyReleased: 0,
        qtyReturned: 0,
        remarks: "",
      })),
      instructorName: details.instructorName.trim(),
      leaderSignature: "", // signatures come in the next step
      instructorSignature: "",
    });

    // Not awaited on purpose, so it works offline. Go straight to the next page.
    done.catch((err) => console.error("Slip was not saved:", err));

    route(`/slips/${id}`);
  }

  // ---------- Step 1: pick items ----------
  if (step === "items") {
    return (
      <div class="borrow">
        <h2>Pick medicines &amp; items</h2>
        <InstallAppButton />
        {offline && (
          <div class="notice offline-notice" role="status">
            <strong>Offline catalog</strong>
            <p>You are viewing the last catalog saved on this device. You can still prepare a request; item availability will be confirmed by the admin when it syncs.</p>
          </div>
        )}
        <input class="search" placeholder="Search medicines or descriptions" value={search}
          onInput={(e) => setSearch(e.currentTarget.value)} />

        {loading && <p>Loading...</p>}
        {!loading && items.length === 0 && (
          <p>{offline ? "No saved catalog is available yet. Connect to the internet once to download the inventory list." : "No medicines or items are listed yet."}</p>
        )}

        <ul class="item-list">
          {visible.map((item) => (
            <ItemRow key={item.id} item={item} qtyMap={qty}
              onChange={(category, maxQty, v) => setQuantity(item, category, maxQty, v)} offline={offline} />
          ))}
        </ul>

        {error && <p class="error">{error}</p>}
        <div class="actions">
          <span>{totalUnits} item(s) selected</span>
          <button class="btn" onClick={toDetails}>Next</button>
        </div>
      </div>
    );
  }

  // ---------- Step 2: group details ----------
  if (step === "details") {
    return (
      <div class="borrow">
        <h2>Group details</h2>

        <label>Group number
          <input type="number" inputMode="numeric" min="1" {...field("groupNumber")} />
        </label>
        <label>Leader's name
          <input {...field("leaderName")} />
        </label>
        <label>Leader's ID number
          <input {...field("leaderIdNumber")} />
        </label>
        <label>Instructor's name
          <input {...field("instructorName")} />
        </label>

        <h3>Other members</h3>
        {members.map((m, i) => (
          <div class="member-row" key={i}>
            <input placeholder="Name" value={m.name}
              onInput={(e) => updateMember(i, "name", e.currentTarget.value)} />
            <input placeholder="ID number" value={m.idNumber}
              onInput={(e) => updateMember(i, "idNumber", e.currentTarget.value)} />
            {members.length > 1 && (
              <button type="button" class="btn-link" onClick={() => removeMember(i)}>Remove</button>
            )}
          </div>
        ))}
        <button type="button" class="btn-link" onClick={addMember}>+ Add member</button>

        {error && <p class="error">{error}</p>}
        <div class="actions">
          <button class="btn-link" onClick={() => { setError(""); setStep("items"); }}>Back</button>
          <button class="btn" onClick={toReview}>Review</button>
        </div>
      </div>
    );
  }

  // ---------- Step 3: review and submit ----------
  return (
    <div class="borrow">
      <h2>Review your slip</h2>

      <p>
        <strong>Group {details.groupNumber}</strong><br />
        Leader: {details.leaderName} ({details.leaderIdNumber})<br />
        Instructor: {details.instructorName}
      </p>

      <h3>Items</h3>
      <ul class="review-list">
        {selected.map((s) => (
          <li key={s.key}>
            {s.qtyRequested} × {s.name}
            {s.category ? ` (${getCategoryLabel(s.category)})` : ""}
          </li>
        ))}
      </ul>

      {members.some((m) => m.name.trim()) && (
        <>
          <h3>Members</h3>
          <ul class="review-list">
            {members.filter((m) => m.name.trim()).map((m, i) => (
              <li key={i}>{m.name} {m.idNumber && `(${m.idNumber})`}</li>
            ))}
          </ul>
        </>
      )}

      <div class="actions">
        <button class="btn-link" onClick={() => setStep("details")}>Back</button>
        <button class="btn" disabled={submitting} onClick={submit}>
          {submitting ? "Submitting..." : "Submit slip"}
        </button>
      </div>
    </div>
  );
}
