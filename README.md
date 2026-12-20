# Lab Track

A mobile-first, offline-capable web app for tracking Bayugan City Health Office medicines and vitamins inventory.

## Features

- **Authentication**: Sign in or sign up with email/password or Google (Firebase Auth), with role-based access (`student` viewer / `admin`).
- **Medicine & Vitamin Inventory (`/inventory`)**: Live overview with summary metrics, search, category/status filters, multi-column sorting, and (for admins) add, inline edit, activate/deactivate, and delete controls.
- **Categories (`/categories`)**: Browse active medicines and vitamins grouped by dosage form (`Tablet`, `Capsule`, `Syrup`, `Drops`).
- **Low Stock Alerts (`/low-stock`)**: Highlights active medicines at 20 units or fewer in any category, with one-click quick restock buttons (`+50`, `+100`) for admins.
- **Dispense & Restock (`/stock`)**: Admin view to atomically dispense or restock quantities by medicine and dosage category.
- **Offline / PWA Support**: Installable Progressive Web App with Firestore persistent local cache for offline resilience.

## Tech Stack

- Vite + Preact (JavaScript)
- `preact-iso` for client-side routing
- Plain CSS (mobile-first)
- Firebase: Firestore (persistent local cache) & Authentication (Email/Password + Google)
- `vite-plugin-pwa`
- Hosting: Firebase Hosting

## Development

```bash
npm install
npm run dev
npm run build
```
