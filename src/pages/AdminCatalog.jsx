import { useEffect, useMemo, useState } from "preact/hooks";
import {
  MEDICINE_CATEGORIES,
  watchItems,
  addItem,
  editItem,
  setItemActive,
  deleteItem,
} from "../lib/items";
import { useCurrentUser } from "../lib/currentUser";

const emptyCategoryInputs = () =>
  Object.fromEntries(MEDICINE_CATEGORIES.map(({ key }) => [key, ""]));

// Blank means N/A; otherwise must be a whole number >= 0.
const isValidOptionalQty = (v) =>
  v === "" || (Number.isInteger(Number(v)) && Number(v) >= 0);

const hasAtLeastOneCategory = (cats) =>
  MEDICINE_CATEGORIES.some(({ key }) => String(cats[key] ?? "").trim() !== "");

const getTotalStock = (item) => {
  if (typeof item.availableQty === "number") return item.availableQty;
  return MEDICINE_CATEGORIES.reduce(
    (sum, { key }) => sum + (item.categories?.[key]?.availableQty ?? 0),
    0
  );
};

const getTotalBorrowed = (item) => {
  let out = 0;
  for (const { key } of MEDICINE_CATEGORIES) {
    const entry = item.categories?.[key];
    if (entry && typeof entry.totalQty === "number" && typeof entry.availableQty === "number") {
      out += Math.max(0, entry.totalQty - entry.availableQty);
    }
  }
  if (out === 0 && typeof item.totalQty === "number" && typeof item.availableQty === "number") {
    out = Math.max(0, item.totalQty - item.availableQty);
  }
  return out;
};

const getCategoryStock = (item, key) => {
  const entry = item.categories?.[key];
  return entry && typeof entry.availableQty === "number" ? entry.availableQty : null;
};

const getStockLevelClass = (qty) => {
  if (qty <= 0) return "stock-badge stock-out";
  if (qty <= 20) return "stock-badge stock-low";
  return "stock-badge stock-ok";
};

const SORT_OPTIONS = [
  { value: "name:asc", label: "Alphabetical (A → Z)" },
  { value: "name:desc", label: "Alphabetical (Z → A)" },
  { value: "stock:desc", label: "Total Stock (High → Low)" },
  { value: "stock:asc", label: "Total Stock (Low → High)" },
  ...MEDICINE_CATEGORIES.flatMap(({ key, label }) => [
    { value: `cat-${key}:desc`, label: `${label} Stock (High → Low)` },
    { value: `cat-${key}:asc`, label: `${label} Stock (Low → High)` },
  ]),
];

export function AdminCatalog() {
  const { role } = useCurrentUser();
  const isAdmin = role === "admin";
  const [items, setItems] = useState([]); // live medicine list from Firestore
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Add form visibility & inputs
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCategories, setNewCategories] = useState(emptyCategoryInputs);

  // Search, filter & sort state
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name:asc");

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({
    name: "",
    description: "",
    categories: emptyCategoryInputs(),
  });

  useEffect(() => {
    return watchItems((list) => {
      setItems(list);
      setLoading(false);
    });
  }, []);

  const [sortField, sortDir] = sortBy.split(":");

  function toggleColumnSort(field, defaultDir = "desc") {
    if (sortField === field) {
      setSortBy(`${field}:${sortDir === "asc" ? "desc" : "asc"}`);
    } else {
      setSortBy(`${field}:${defaultDir}`);
    }
  }

  function flipSortDirection() {
    setSortBy(`${sortField}:${sortDir === "asc" ? "desc" : "asc"}`);
  }

  function sortIndicator(field) {
    if (sortField !== field) {
      return (
        <span class="sort-arrow muted" aria-hidden="true">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
          </svg>
        </span>
      );
    }
    return (
      <span class="sort-arrow active" aria-hidden="true">
        {sortDir === "asc" ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        ) : (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        )}
      </span>
    );
  }

  // Summary counts across entire inventory
  const stats = useMemo(() => {
    let totalUnits = 0;
    let activeCount = 0;
    let lowOrOutCount = 0;
    for (const item of items) {
      if (item.active !== false) activeCount += 1;
      const total = getTotalStock(item);
      totalUnits += total;
      const hasLowOrOut =
        total <= 0 ||
        MEDICINE_CATEGORIES.some(({ key }) => {
          const qty = getCategoryStock(item, key);
          return qty !== null && qty <= 20;
        });
      if (item.active !== false && hasLowOrOut) lowOrOutCount += 1;
    }
    return {
      totalMedicines: items.length,
      activeCount,
      totalUnits,
      lowOrOutCount,
    };
  }, [items]);

  // Filtered and sorted inventory list
  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (statusFilter === "active" && item.active === false) return false;
      if (statusFilter === "inactive" && item.active !== false) return false;
      if (categoryFilter !== "all" && getCategoryStock(item, categoryFilter) === null) {
        return false;
      }
      if (q) {
        const inName = (item.name || "").toLowerCase().includes(q);
        const inDesc = (item.description || "").toLowerCase().includes(q);
        if (!inName && !inDesc) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortField === "name") {
        return (a.name || "").localeCompare(b.name || "") * dir;
      }
      if (sortField === "stock") {
        const diff = (getTotalStock(a) - getTotalStock(b)) * dir;
        return diff !== 0 ? diff : (a.name || "").localeCompare(b.name || "");
      }
      if (sortField.startsWith("cat-")) {
        const catKey = sortField.slice(4);
        const qa = getCategoryStock(a, catKey);
        const qb = getCategoryStock(b, catKey);
        // Keep N/A entries at the bottom regardless of sort direction
        if (qa === null && qb === null) return (a.name || "").localeCompare(b.name || "");
        if (qa === null) return 1;
        if (qb === null) return -1;
        const diff = (qa - qb) * dir;
        return diff !== 0 ? diff : (a.name || "").localeCompare(b.name || "");
      }
      return 0;
    });
  }, [items, search, categoryFilter, statusFilter, sortField, sortDir]);

  function handleAdd(e) {
    e.preventDefault();
    setError("");
    setFeedback("");
    if (!newName.trim()) {
      setError("Enter a medicine or vitamin name.");
      return;
    }
    if (!newDescription.trim()) {
      setError("Enter a detailed description for this medicine.");
      return;
    }
    for (const { key, label } of MEDICINE_CATEGORIES) {
      if (!isValidOptionalQty(newCategories[key])) {
        setError(`${label} quantity must be a whole number (0 or higher), or leave blank for N/A.`);
        return;
      }
    }
    if (!hasAtLeastOneCategory(newCategories)) {
      setError("Enter a quantity for at least one category (Tablet, Capsule, Syrup, or Drops).");
      return;
    }

    const addedName = newName.trim();
    addItem({
      name: addedName,
      description: newDescription,
      categories: newCategories,
    })
      .then(() => setFeedback(`Added "${addedName}" to inventory.`))
      .catch((err) => {
        console.error(err);
        setError("Could not add the medicine.");
      });

    setNewName("");
    setNewDescription("");
    setNewCategories(emptyCategoryInputs());
    setShowAddForm(false);
  }

  function startEdit(item) {
    const categories = {};
    for (const { key } of MEDICINE_CATEGORIES) {
      const entry = item.categories?.[key];
      categories[key] =
        entry && typeof entry.availableQty === "number" ? String(entry.availableQty) : "";
    }
    setEditingId(item.id);
    setDraft({
      name: item.name || "",
      description: item.description || "",
      categories,
    });
    setError("");
    setFeedback("");
  }

  function saveEdit(item) {
    setError("");
    setFeedback("");
    if (!draft.name.trim()) {
      setError("Enter a medicine or vitamin name.");
      return;
    }
    if (!draft.description.trim()) {
      setError("Enter a detailed description for this medicine.");
      return;
    }
    for (const { key, label } of MEDICINE_CATEGORIES) {
      const raw = draft.categories[key];
      if (!isValidOptionalQty(raw)) {
        setError(`${label} quantity must be a whole number (0 or higher), or leave blank for N/A.`);
        return;
      }
      const prev = item.categories?.[key];
      const out =
        prev && typeof prev.totalQty === "number" && typeof prev.availableQty === "number"
          ? Math.max(0, prev.totalQty - prev.availableQty)
          : 0;
      if (raw === "" && out > 0) {
        setError(`${label} has ${out} unit(s) currently out and cannot be set to N/A.`);
        return;
      }
    }
    if (!hasAtLeastOneCategory(draft.categories)) {
      setError("Enter a quantity for at least one category (Tablet, Capsule, Syrup, or Drops).");
      return;
    }

    const updatedName = draft.name.trim();
    editItem(item, draft)
      .then(() => setFeedback(`Updated "${updatedName}".`))
      .catch((err) => {
        console.error(err);
        setError("Could not save changes.");
      });
    setEditingId(null);
  }

  function toggleActive(item) {
    setError("");
    setFeedback("");
    const nextActive = !item.active;
    setItemActive(item.id, nextActive)
      .then(() => setFeedback(`${nextActive ? "Activated" : "Deactivated"} "${item.name}".`))
      .catch((err) => {
        console.error(err);
        setError("Could not update the medicine.");
      });
  }

  function handleDelete(item) {
    setError("");
    setFeedback("");
    const out = getTotalBorrowed(item);
    if (out > 0) {
      setError(`Cannot delete "${item.name}" while ${out} unit(s) are currently out. Deactivate it instead.`);
      return;
    }
    if (!window.confirm(`Permanently delete "${item.name}" from the inventory? This cannot be undone.`)) {
      return;
    }
    deleteItem(item.id)
      .then(() => {
        if (editingId === item.id) setEditingId(null);
        setFeedback(`Deleted "${item.name}".`);
      })
      .catch((err) => {
        console.error(err);
        setError("Could not delete the medicine.");
      });
  }

  return (
    <div class="catalog">
      <div class="catalog-header">
        <div>
          <h2>Medicine &amp; Vitamin Inventory</h2>
          <p class="catalog-subtitle">Bayugan City Health Office stock overview</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            class="btn"
            onClick={() => {
              setShowAddForm((v) => !v);
              setError("");
              setFeedback("");
            }}
          >
            {showAddForm ? "Close Form" : "+ Add Medicine"}
          </button>
        )}
      </div>

      {/* Summary metrics */}
      <div class="inventory-stats" aria-label="Inventory summary">
        <div class="stat-card">
          <span class="stat-label">Medicines</span>
          <strong class="stat-value">{stats.totalMedicines}</strong>
          <small>{stats.activeCount} active</small>
        </div>
        <div class="stat-card">
          <span class="stat-label">Total Stock</span>
          <strong class="stat-value">{stats.totalUnits.toLocaleString()}</strong>
          <small>units available</small>
        </div>
        <div class={`stat-card ${stats.lowOrOutCount > 0 ? "stat-card-warn" : ""}`}>
          <span class="stat-label">Low / Out</span>
          <strong class="stat-value">{stats.lowOrOutCount}</strong>
          <small>need restock</small>
        </div>
      </div>

      {/* Create form */}
      {showAddForm && (
        <form class="medicine-form" onSubmit={handleAdd}>
          <h3>Add New Medicine / Vitamin</h3>
          <label>
            Medicine / Vitamin Name
            <input
              placeholder="e.g. Amoxicillin"
              value={newName}
              onInput={(e) => setNewName(e.currentTarget.value)}
            />
          </label>

          <label>
            Detailed Description
            <textarea
              rows="2"
              placeholder="Dosage strength, therapeutic use, storage notes, or instructions"
              value={newDescription}
              onInput={(e) => setNewDescription(e.currentTarget.value)}
            />
          </label>

          <div class="category-inputs">
            {MEDICINE_CATEGORIES.map(({ key, label }) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  placeholder="N/A"
                  value={newCategories[key]}
                  onInput={(e) =>
                    setNewCategories({ ...newCategories, [key]: e.currentTarget.value })
                  }
                />
              </label>
            ))}
          </div>

          <p class="form-hint">Leave a category blank if not applicable (N/A).</p>
          <div class="form-actions">
            <button class="btn" type="submit">Save Medicine</button>
            <button
              type="button"
              class="btn-link"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div class="inventory-toolbar">
        <div class="toolbar-search">
          <input
            type="search"
            aria-label="Search medicines"
            placeholder="Search by medicine name or description..."
            value={search}
            onInput={(e) => setSearch(e.currentTarget.value)}
          />
        </div>

        <div class="toolbar-controls">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.currentTarget.value)}
          >
            <option value="all">All categories</option>
            {MEDICINE_CATEGORIES.map(({ key, label }) => (
              <option key={key} value={key}>Has {label}</option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.currentTarget.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>

          <div class="sort-group">
            <select
              aria-label="Sort inventory"
              value={sortBy}
              onChange={(e) => setSortBy(e.currentTarget.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              class="btn-sort-flip"
              onClick={flipSortDirection}
              title={`Reverse sort order (currently ${sortDir === "asc" ? "ascending" : "descending"})`}
              aria-label="Reverse sort order"
            >
              {sortDir === "asc" ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m5 12 7-7 7 7" />
                  <path d="M12 19V5" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14" />
                  <path d="m19 12-7 7-7-7" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {error && <p class="error" role="alert">{error}</p>}
      {feedback && <p class="feedback-msg" role="status">{feedback}</p>}
      {loading && <p>Loading inventory...</p>}

      {!loading && items.length === 0 && (
        <div class="empty-state">
          <p>No medicines in the inventory yet.</p>
          {isAdmin && (
            <button type="button" class="btn" onClick={() => setShowAddForm(true)}>
              + Add your first medicine
            </button>
          )}
        </div>
      )}

      {!loading && items.length > 0 && visibleItems.length === 0 && (
        <div class="empty-state">
          <p>No medicines match your current search or filters.</p>
          <button
            type="button"
            class="btn-link"
            onClick={() => {
              setSearch("");
              setCategoryFilter("all");
              setStatusFilter("all");
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      {!loading && visibleItems.length > 0 && (
        <>
          <p class="results-meta">
            Showing {visibleItems.length} of {items.length} medicine(s)
          </p>
          <div class="inventory-table-wrap">
            <table class="inventory-table">
              <thead>
                <tr>
                  <th>
                    <button
                      type="button"
                      class="th-sort-btn"
                      onClick={() => toggleColumnSort("name", "asc")}
                    >
                      Names {sortIndicator("name")}
                    </button>
                  </th>
                  {MEDICINE_CATEGORIES.map(({ key, label }) => (
                    <th key={key}>
                      <button
                        type="button"
                        class="th-sort-btn th-sort-center"
                        onClick={() => toggleColumnSort(`cat-${key}`, "desc")}
                      >
                        {label} {sortIndicator(`cat-${key}`)}
                      </button>
                    </th>
                  ))}
                  <th>
                    <button
                      type="button"
                      class="th-sort-btn th-sort-center"
                      onClick={() => toggleColumnSort("stock", "desc")}
                    >
                      Total {sortIndicator("stock")}
                    </button>
                  </th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {visibleItems.map((item) => {
                  const isEditing = editingId === item.id;
                  const totalAvail = getTotalStock(item);
                  const totalOut = getTotalBorrowed(item);
                  return (
                    <tr class={item.active === false ? "inactive" : ""} key={item.id}>
                      <td class="med-name-cell">
                        {isEditing ? (
                          <div class="med-edit-text">
                            <input
                              aria-label="Medicine name"
                              value={draft.name}
                              onInput={(e) => setDraft({ ...draft, name: e.currentTarget.value })}
                            />
                            <textarea
                              rows="2"
                              aria-label="Detailed description"
                              placeholder="Detailed description"
                              value={draft.description}
                              onInput={(e) =>
                                setDraft({ ...draft, description: e.currentTarget.value })
                              }
                            />
                          </div>
                        ) : (
                          <>
                            <div class="med-name-line">
                              <strong>{item.name}</strong>
                              {item.active === false && <span class="badge-inactive">Inactive</span>}
                            </div>
                            {item.description && <p class="med-desc">{item.description}</p>}
                          </>
                        )}
                      </td>

                      {MEDICINE_CATEGORIES.map(({ key, label }) => {
                        const entry = item.categories?.[key];
                        const out =
                          entry && typeof entry.totalQty === "number"
                            ? Math.max(0, entry.totalQty - entry.availableQty)
                            : 0;
                        return (
                          <td class="med-qty-cell" key={key}>
                            {isEditing ? (
                              <input
                                type="number"
                                min="0"
                                inputMode="numeric"
                                aria-label={`${label} quantity`}
                                placeholder="N/A"
                                value={draft.categories[key]}
                                onInput={(e) =>
                                  setDraft({
                                    ...draft,
                                    categories: {
                                      ...draft.categories,
                                      [key]: e.currentTarget.value,
                                    },
                                  })
                                }
                              />
                            ) : entry ? (
                              <>
                                <span class={getStockLevelClass(entry.availableQty)}>
                                  {entry.availableQty.toLocaleString()}
                                </span>
                                {out > 0 && <small class="qty-sub">of {entry.totalQty}</small>}
                              </>
                            ) : (
                              <span class="qty-na">N/A</span>
                            )}
                          </td>
                        );
                      })}

                      <td class="med-qty-cell med-total-cell">
                        <strong class="qty-total">{totalAvail.toLocaleString()}</strong>
                        {totalOut > 0 && <small class="qty-sub">{totalOut} out</small>}
                      </td>

                      {isAdmin && (
                        <td class="med-actions-cell">
                          {isEditing ? (
                            <div class="action-stack">
                              <button class="btn btn-sm" onClick={() => saveEdit(item)}>Save</button>
                              <button class="btn-link" onClick={() => setEditingId(null)}>Cancel</button>
                            </div>
                          ) : (
                            <div class="action-stack">
                              <button class="btn-link" onClick={() => startEdit(item)}>Edit</button>
                              <button class="btn-link" onClick={() => toggleActive(item)}>
                                {item.active === false ? "Activate" : "Deactivate"}
                              </button>
                              <button class="btn-link btn-link-danger" onClick={() => handleDelete(item)}>
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}