items/{itemId}                 // Bayugan City Health Office medicines & vitamins
  name (string)                // e.g. "Amoxicillin", "Paracetamol", "Multivitamins"
  description (string)         // detailed description of the medicine/vitamin
  categories (map)             // null when N/A, or { totalQty (number), availableQty (number) }
    tablet:  { totalQty, availableQty } | null
    capsule: { totalQty, availableQty } | null
    syrup:   { totalQty, availableQty } | null
    drops:   { totalQty, availableQty } | null
  totalQty (number)            // sum of non-null category totalQty
  availableQty (number)        // sum of non-null category availableQty
  active (boolean)
  createdAt, updatedAt (timestamps)

users/{uid}
  email (string)
  name (string)
  role (string)                // student | admin
  createdAt (timestamp)
