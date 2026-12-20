import { MEDICINE_CATEGORIES } from "../lib/items";
import { QtyStepper } from "./QtyStepper";

export function ItemRow({ item, qtyMap = {}, onChange, offline = false }) {
  const hasCategories =
    item.categories &&
    MEDICINE_CATEGORIES.some(({ key }) => item.categories[key] !== null && item.categories[key] !== undefined);

  if (!hasCategories) {
    const maxQty = offline ? item.totalQty : item.availableQty;
    const soldOut = maxQty <= 0;
    const key = `${item.id}:`;
    return (
      <li class={`item-row ${soldOut ? "sold-out" : ""}`}>
        <div class="item-info">
          <strong>{item.name}</strong>
          {item.description && <p class="med-desc">{item.description}</p>}
          <small>
            {soldOut
              ? "Not available"
              : offline
                ? `Up to ${maxQty} in catalog`
                : `${item.availableQty} available`}
          </small>
        </div>
        {!soldOut && (
          <QtyStepper value={qtyMap[key] || 0} max={maxQty} onChange={(v) => onChange(null, maxQty, v)} />
        )}
      </li>
    );
  }

  const activeCategories = MEDICINE_CATEGORIES.filter(({ key }) => item.categories[key]);

  return (
    <li class="item-row item-row-medicine">
      <div class="item-info">
        <strong>{item.name}</strong>
        {item.description && <p class="med-desc">{item.description}</p>}
      </div>
      <div class="item-category-list">
        {activeCategories.map(({ key, label }) => {
          const entry = item.categories[key];
          const maxQty = offline ? entry.totalQty : entry.availableQty;
          const soldOut = maxQty <= 0;
          const mapKey = `${item.id}:${key}`;
          return (
            <div class={`item-category-row ${soldOut ? "sold-out" : ""}`} key={key}>
              <div>
                <span class="category-pill">{label}</span>
                <small>
                  {soldOut
                    ? "Not available"
                    : offline
                      ? `Up to ${maxQty} in catalog`
                      : `${entry.availableQty} available`}
                </small>
              </div>
              {!soldOut && (
                <QtyStepper
                  value={qtyMap[mapKey] || 0}
                  max={maxQty}
                  onChange={(v) => onChange(key, maxQty, v)}
                />
              )}
            </div>
          );
        })}
      </div>
    </li>
  );
}
