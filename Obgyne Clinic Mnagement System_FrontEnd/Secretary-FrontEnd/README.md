# OB-GYNE Clinic: Secretary Frontend (React + Vite)

Pages (top navigation, hash routes):

| Route | Page | WBS |
|-------|------|-----|
| `#/register` | Register patient | 2.2.1 |
| `#/payment` | Medicine payment (Bayad sa gamot) | **2.3.1** |
| `#/inventory` | Medicine inventory | **2.3.2** |
| `#/sales` | Sales records | **2.3.2** |

## Run

```bash
npm install
npm run dev          # http://localhost:5173
```

Start the backend first (see its README). The API address defaults to `http://localhost:3000`. To change it copy `.env.example` to `.env` and edit `VITE_API_URL`.

## What the 2.3 pages do

- **Medicine payment:** search and select a registered patient, tap medicines to add them, adjust quantities with the stepper, enter the amount paid (quick-amount buttons included). Totals and change update live. Quantities above stock are flagged immediately, and **Review payment** opens a confirmation before anything is saved. The receipt can be printed.
- **Inventory:** list with price, quantity and a coloured low/out-of-stock indicator, summary cards, search and stock filter. Add, edit, restock, archive and view the stock history of each medicine.
- **Sales records:** date presets or a custom range, totals, daily chart, searchable paginated transactions (click a receipt to expand its items), and an "Items sold & remaining stock" view. Print-friendly.

`npm run lint` is clean.
