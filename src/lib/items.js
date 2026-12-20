import {
  collection, doc, addDoc, updateDoc, deleteDoc, query, where, onSnapshot, serverTimestamp, increment,
} from "firebase/firestore";
import { db } from "../firebase";

const itemsRef = collection(db, "items");

export const MEDICINE_CATEGORIES = [
  { key: "tablet", label: "Tablet" },
  { key: "capsule", label: "Capsule" },
  { key: "syrup", label: "Syrup" },
  { key: "drops", label: "Drops" },
];

// Compute overall totals across all non-N/A categories.
function summarizeCategories(categories = {}) {
  let totalQty = 0;
  let availableQty = 0;
  for (const { key } of MEDICINE_CATEGORIES) {
    const entry = categories?.[key];
    if (entry && typeof entry.totalQty === "number") {
      totalQty += entry.totalQty;
      availableQty += typeof entry.availableQty === "number" ? entry.availableQty : entry.totalQty;
    }
  }
  return { totalQty, availableQty };
}

// Normalize raw form input ({ tablet: "", capsule: "400", ... }) into Firestore map.
// Blank / null / undefined means N/A (stored as null).
function buildCategoriesFromInput(rawCategories = {}) {
  const categories = {};
  for (const { key } of MEDICINE_CATEGORIES) {
    const raw = rawCategories[key];
    if (raw === null || raw === undefined || String(raw).trim() === "") {
      categories[key] = null;
      continue;
    }
    const qty = Math.max(0, Math.floor(Number(raw)));
    categories[key] = {
      availableQty: qty,
      totalQty: qty,
    };
  }
  return categories;
}

// Live list. Users use { onlyActive: true }; the admin catalog page shows everything.
export function watchItems(callback, { onlyActive = false } = {}) {
  const q = onlyActive ? query(itemsRef, where("active", "==", true)) : itemsRef;
  return onSnapshot(q, { includeMetadataChanges: true }, (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    callback(items, { fromCache: snap.metadata.fromCache });
  });
}

export function addItem({ name, description = "", categories: rawCategories = {} }) {
  const categories = buildCategoriesFromInput(rawCategories);
  const { totalQty, availableQty } = summarizeCategories(categories);
  return addDoc(itemsRef, {
    name: name.trim(),
    description: description.trim(),
    categories,
    totalQty,
    availableQty,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// Toggle whether a medicine is active in stock views.
export function setItemActive(id, active) {
  return updateDoc(doc(db, "items", id), {
    active,
    updatedAt: serverTimestamp(),
  });
}

// Permanently remove a medicine from the inventory catalog.
export function deleteItem(id) {
  return deleteDoc(doc(db, "items", id));
}

// Atomically dispense (negative delta) or restock (positive delta) a medicine category.
export function adjustCategoryStock(itemId, category, delta) {
  return updateDoc(doc(db, "items", itemId), {
    [`categories.${category}.availableQty`]: increment(delta),
    [`categories.${category}.totalQty`]: increment(delta),
    availableQty: increment(delta),
    totalQty: increment(delta),
    updatedAt: serverTimestamp(),
  });
}

// Update a medicine's name, detailed description, and per-category quantities.
export function editItem(item, { name, description = "", categories: rawCategories = {} }) {
  const categories = buildCategoriesFromInput(rawCategories);
  const { totalQty, availableQty } = summarizeCategories(categories);
  return updateDoc(doc(db, "items", item.id), {
    name: name.trim(),
    description: description.trim(),
    categories,
    totalQty,
    availableQty,
    updatedAt: serverTimestamp(),
  });
}
