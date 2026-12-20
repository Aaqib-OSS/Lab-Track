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

slips/{slipId}                 // Borrower's / request slip
  code (string)                // short backup code
  status (string)              // submitted | released | returned | rejected
  createdBy (string)           // uid
  createdAt, releasedAt, returnedAt (timestamps)
  groupNumber (number)
  leaderName, leaderIdNumber, leaderEmail (strings)
  members (array of maps)      // { name, idNumber }
  items (array of maps)        // { itemId, category, name, qtyRequested, qtyReleased, qtyReturned, remarks }
  leaderSignature (string)     // image data
  instructorName (string), instructorSignature (string)
  releasedBy (string), returnNotes (string)

users/{uid}
  email (string), name (string), role (string)   // student | admin