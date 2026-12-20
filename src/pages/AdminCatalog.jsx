import { useEffect, useState } from "preact/hooks";
import {
  MEDICINE_CATEGORIES,
  watchItems,
  addItem,
  editItem,
  setItemActive,
} from "../lib/items";

const emptyCategoryInputs = () =>
  Object.fromEntries(MEDICINE_CATEGORIES.map(({ key }) => [key, ""]));

// Blank means N/A; otherwise must be a whole number >= 0.
const isValidOptionalQty = (v) =>
  v === "" || (Number.isInteger(Number(v)) && Number(v) >= 0);

const hasAtLeastOneCategory = (cats) =>
  MEDICINE_CATEGORIES.some(({ key }) => String(cats[key] ?? "").trim() !== "");

export function AdminCatalog() {
  const [items, setItems] = useState([]); // live medicine list from Firestore
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Add medicine form
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newCategories, setNewCategories] = useState(emptyCategoryInputs);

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

  function handleAdd(e) {
    e.preventDefault();
    setError("");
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

    addItem({
      name: newName,
      description: newDescription,
      categories: newCategories,
    }).catch((err) => {
      console.error(err);
      setError("Could not add the medicine.");
    });

    setNewName("");
    setNewDescription("");
    setNewCategories(emptyCategoryInputs());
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
  }

  function saveEdit(item) {
    setError("");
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

    editItem(item, draft).catch((err) => {
      console.error(err);
      setError("Could not save changes.");
    });
    setEditingId(null);
  }

  function toggleActive(item) {
    setItemActive(item.id, !item.active).catch((err) => {
      console.error(err);
      setError("Could not update the medicine.");
    });
  }

  return (
    <div class="catalog">
      <h2>Medicine &amp; Vitamin Inventory</h2>

      <form class="medicine-form" onSubmit={handleAdd}>
        <div class="medicine-form-row">
          <label>
            Medicine / Vitamin Name
            <input
              placeholder="e.g. Amoxicillin"
              value={newName}
              onInput={(e) => setNewName(e.currentTarget.value)}
            />
          </label>
        </div>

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
        <button class="btn" type="submit">Add medicine</button>
      </form>

      {error && <p class="error">{error}</p>}
      {loading && <p>Loading...</p>}
      {!loading && items.length === 0 && <p>No medicines yet. Add your first one above.</p>}

      {!loading && items.length > 0 && (
        <div class="inventory-table-wrap">
          <table class="inventory-table">
            <thead>
              <tr>
                <th>Names</th>
                {MEDICINE_CATEGORIES.map(({ key, label }) => (
                  <th key={key}>{label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <tr class={item.active ? "" : "inactive"} key={item.id}>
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
                          <strong>{item.name}</strong>
                          {!item.active && <span class="badge-inactive">Inactive</span>}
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
                              <span class="qty-num">{entry.availableQty}</span>
                              {out > 0 && <small class="qty-sub">of {entry.totalQty}</small>}
                            </>
                          ) : (
                            <span class="qty-na">N/A</span>
                          )}
                        </td>
                      );
                    })}

                    <td class="med-actions-cell">
                      {isEditing ? (
                        <>
                          <button class="btn btn-sm" onClick={() => saveEdit(item)}>Save</button>
                          <button class="btn-link" onClick={() => setEditingId(null)}>Cancel</button>
                        </>
                      ) : (
                        <>
                          <button class="btn-link" onClick={() => startEdit(item)}>Edit</button>
                          <button class="btn-link" onClick={() => toggleActive(item)}>
                            {item.active ? "Deactivate" : "Activate"}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}