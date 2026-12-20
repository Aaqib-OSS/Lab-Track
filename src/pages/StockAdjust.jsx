import { useEffect, useMemo, useState } from "preact/hooks";
import { MEDICINE_CATEGORIES, watchItems, adjustCategoryStock } from "../lib/items";

export function StockAdjust() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("dispense"); // "dispense" | "restock"
  const [selectedId, setSelectedId] = useState("");
  const [selectedCat, setSelectedCat] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    return watchItems((list) => {
      setItems(list);
      setLoading(false);
    }, { onlyActive: true });
  }, []);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) || null,
    [items, selectedId]
  );

  const availableCategories = useMemo(() => {
    if (!selectedItem) return [];
    return MEDICINE_CATEGORIES.filter(({ key }) => selectedItem.categories?.[key]);
  }, [selectedItem]);

  useEffect(() => {
    if (!selectedItem) {
      setSelectedCat("");
      return;
    }
    if (!selectedItem.categories?.[selectedCat]) {
      setSelectedCat(availableCategories[0]?.key || "");
    }
  }, [selectedItem, availableCategories, selectedCat]);

  const currentQty =
    selectedItem && selectedCat
      ? selectedItem.categories?.[selectedCat]?.availableQty ?? 0
      : null;

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFeedback("");

    if (!selectedItem || !selectedCat) {
      setError("Select a medicine and dosage category.");
      return;
    }
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0) {
      setError("Enter a whole number greater than 0.");
      return;
    }
    if (mode === "dispense" && n > currentQty) {
      setError(`Only ${currentQty} unit(s) available to dispense.`);
      return;
    }

    const delta = mode === "dispense" ? -n : n;
    const catLabel = MEDICINE_CATEGORIES.find((c) => c.key === selectedCat)?.label || selectedCat;

    setBusy(true);
    adjustCategoryStock(selectedItem.id, selectedCat, delta)
      .then(() => {
        setFeedback(
          `${mode === "dispense" ? "Dispensed" : "Restocked"} ${n} ${catLabel} of "${selectedItem.name}".`
        );
        setAmount("");
      })
      .catch((err) => {
        console.error(err);
        setError("Could not update stock. Please try again.");
      })
      .finally(() => setBusy(false));
  }

  return (
    <div class="catalog">
      <div class="catalog-header">
        <div>
          <h2>Dispense &amp; Restock</h2>
          <p class="catalog-subtitle">Quickly update medicine quantities by category</p>
        </div>
      </div>

      {loading && <p>Loading...</p>}

      {!loading && items.length === 0 && (
        <div class="empty-state">
          <p>No active medicines in inventory yet. Add medicines from the Inventory tab first.</p>
        </div>
      )}

      {!loading && items.length > 0 && (
        <form class="medicine-form" onSubmit={handleSubmit}>
          <div class="mode-toggle" role="group" aria-label="Stock action">
            <button
              type="button"
              class={`mode-btn ${mode === "dispense" ? "active" : ""}`}
              onClick={() => { setMode("dispense"); setError(""); setFeedback(""); }}
            >
              Dispense (−)
            </button>
            <button
              type="button"
              class={`mode-btn ${mode === "restock" ? "active" : ""}`}
              onClick={() => { setMode("restock"); setError(""); setFeedback(""); }}
            >
              Restock (+)
            </button>
          </div>

          <label>
            Medicine / Vitamin
            <select
              value={selectedId}
              onChange={(e) => { setSelectedId(e.currentTarget.value); setError(""); setFeedback(""); }}
            >
              <option value="">Select a medicine...</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </label>

          {selectedItem && (
            <>
              {selectedItem.description && (
                <p class="med-desc stock-selected-desc">{selectedItem.description}</p>
              )}

              <label>
                Category
                <select
                  value={selectedCat}
                  onChange={(e) => setSelectedCat(e.currentTarget.value)}
                >
                  {availableCategories.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label} ({selectedItem.categories[key].availableQty} in stock)
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Quantity to {mode === "dispense" ? "dispense" : "add"}
                <input
                  type="number"
                  min="1"
                  max={mode === "dispense" ? currentQty : undefined}
                  inputMode="numeric"
                  placeholder="Enter quantity"
                  value={amount}
                  onInput={(e) => setAmount(e.currentTarget.value)}
                />
              </label>

              {currentQty !== null && (
                <p class="form-hint">
                  Current stock: <strong>{currentQty.toLocaleString()}</strong>
                </p>
              )}
            </>
          )}

          {error && <p class="error" role="alert">{error}</p>}
          {feedback && <p class="feedback-msg" role="status">{feedback}</p>}

          <button class="btn" type="submit" disabled={busy || !selectedItem || !selectedCat}>
            {busy
              ? "Updating..."
              : mode === "dispense"
                ? "Confirm Dispense"
                : "Confirm Restock"}
          </button>
        </form>
      )}
    </div>
  );
}
