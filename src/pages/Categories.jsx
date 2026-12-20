import { useEffect, useMemo, useState } from "preact/hooks";
import { MEDICINE_CATEGORIES, watchItems } from "../lib/items";

const getStockBadgeClass = (qty) => {
  if (qty <= 0) return "stock-badge stock-out";
  if (qty <= 20) return "stock-badge stock-low";
  return "stock-badge stock-ok";
};

export function Categories() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCat, setActiveCat] = useState("tablet");

  useEffect(() => {
    return watchItems((list) => {
      setItems(list);
      setLoading(false);
    }, { onlyActive: true });
  }, []);

  const categorySummary = useMemo(() => {
    return MEDICINE_CATEGORIES.map(({ key, label }) => {
      let count = 0;
      let totalUnits = 0;
      for (const item of items) {
        const entry = item.categories?.[key];
        if (entry && typeof entry.availableQty === "number") {
          count += 1;
          totalUnits += entry.availableQty;
        }
      }
      return { key, label, count, totalUnits };
    });
  }, [items]);

  const matchingMedicines = useMemo(() => {
    return items
      .filter((item) => item.categories?.[activeCat])
      .sort((a, b) => (b.categories[activeCat].availableQty ?? 0) - (a.categories[activeCat].availableQty ?? 0));
  }, [items, activeCat]);

  const activeLabel = MEDICINE_CATEGORIES.find((c) => c.key === activeCat)?.label || activeCat;

  return (
    <div class="catalog">
      <div class="catalog-header">
        <div>
          <h2>Categories</h2>
          <p class="catalog-subtitle">Browse medicines and vitamins by dosage form</p>
        </div>
      </div>

      <div class="category-tabs" role="tablist" aria-label="Medicine categories">
        {categorySummary.map((cat) => (
          <button
            key={cat.key}
            type="button"
            role="tab"
            aria-selected={activeCat === cat.key}
            class={`category-tab ${activeCat === cat.key ? "active" : ""}`}
            onClick={() => setActiveCat(cat.key)}
          >
            <strong>{cat.label}</strong>
            <span>{cat.count} item(s)</span>
            <small>{cat.totalUnits.toLocaleString()} units</small>
          </button>
        ))}
      </div>

      {loading && <p>Loading...</p>}

      {!loading && matchingMedicines.length === 0 && (
        <div class="empty-state">
          <p>No medicines are currently listed under <strong>{activeLabel}</strong>.</p>
        </div>
      )}

      {!loading && matchingMedicines.length > 0 && (
        <ul class="catalog-list">
          {matchingMedicines.map((item) => {
            const qty = item.categories[activeCat].availableQty;
            return (
              <li class="catalog-item category-med-card" key={item.id}>
                <div class="item-info">
                  <strong>{item.name}</strong>
                  {item.description && <p class="med-desc">{item.description}</p>}
                </div>
                <div class="category-med-stock">
                  <span class={getStockBadgeClass(qty)}>{qty.toLocaleString()}</span>
                  <small>{activeLabel}</small>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
