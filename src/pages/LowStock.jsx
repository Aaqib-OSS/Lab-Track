import { useEffect, useMemo, useState } from "preact/hooks";
import { MEDICINE_CATEGORIES, watchItems, adjustCategoryStock } from "../lib/items";
import { useCurrentUser } from "../lib/currentUser";

const LOW_STOCK_THRESHOLD = 20;

export function LowStock() {
  const { role } = useCurrentUser();
  const isAdmin = role === "admin";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    return watchItems((list) => {
      setItems(list);
      setLoading(false);
    }, { onlyActive: true });
  }, []);

  const alerts = useMemo(() => {
    const list = [];
    for (const item of items) {
      for (const { key, label } of MEDICINE_CATEGORIES) {
        const entry = item.categories?.[key];
        if (entry && typeof entry.availableQty === "number" && entry.availableQty <= LOW_STOCK_THRESHOLD) {
          list.push({
            key: `${item.id}:${key}`,
            itemId: item.id,
            name: item.name,
            description: item.description,
            category: key,
            categoryLabel: label,
            qty: entry.availableQty,
          });
        }
      }
    }
    return list.sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name));
  }, [items]);

  function quickRestock(alertItem, amount) {
    setError("");
    setFeedback("");
    adjustCategoryStock(alertItem.itemId, alertItem.category, amount)
      .then(() =>
        setFeedback(`Restocked +${amount} ${alertItem.categoryLabel} for "${alertItem.name}".`)
      )
      .catch((err) => {
        console.error(err);
        setError("Could not restock this item.");
      });
  }

  return (
    <div class="catalog">
      <div class="catalog-header">
        <div>
          <h2>Low Stock Alerts</h2>
          <p class="catalog-subtitle">
            Active medicines with {LOW_STOCK_THRESHOLD} or fewer units in any category
          </p>
        </div>
      </div>

      {error && <p class="error" role="alert">{error}</p>}
      {feedback && <p class="feedback-msg" role="status">{feedback}</p>}
      {loading && <p>Loading...</p>}

      {!loading && alerts.length === 0 && (
        <div class="empty-state">
          <p>All stocked medicines are above {LOW_STOCK_THRESHOLD} units.</p>
        </div>
      )}

      {!loading && alerts.length > 0 && (
        <ul class="catalog-list">
          {alerts.map((a) => (
            <li class="catalog-item low-stock-card" key={a.key}>
              <div class="item-info">
                <div class="med-name-line">
                  <strong>{a.name}</strong>
                  <span class="category-pill">{a.categoryLabel}</span>
                  <span class={a.qty <= 0 ? "stock-badge stock-out" : "stock-badge stock-low"}>
                    {a.qty <= 0 ? "Out of stock" : `${a.qty} left`}
                  </span>
                </div>
                {a.description && <p class="med-desc">{a.description}</p>}
              </div>
              {isAdmin && (
                <div class="action-stack">
                  <button type="button" class="btn btn-sm" onClick={() => quickRestock(a, 50)}>
                    +50
                  </button>
                  <button type="button" class="btn btn-sm" onClick={() => quickRestock(a, 100)}>
                    +100
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
