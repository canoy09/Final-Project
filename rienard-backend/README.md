# Obgyne Clinic Backend (Node.js + Express + MySQL/XAMPP)

## 1. XAMPP
1. Open XAMPP Control Panel → **Start** Apache and MySQL.
2. Go to http://localhost/phpmyadmin → **Import** → choose `database.sql` → **Go**.
   - This creates the `obgyne_clinic` database and all tables.
   - **Already imported the old version?** Import the new `database.sql` again. It only adds the
     new appointment tables (`clinic_schedule`, `clinic_closures`, `appointments`);
     your existing patient accounts are untouched.

## 2. Node.js
```
cd backend
npm install
copy .env.example .env      (Windows)   /   cp .env.example .env   (Mac/Linux)
npm run dev
```
You should see `API running at http://localhost:5000` and `MySQL connected.`
Change `JWT_SECRET` in `.env` to your own long random text.

Optional: `npm run seed` adds two test patients (`ana.reyes@clinic.test` / `Patient123`) and
sample appointments (approved, pending, rejected) for Ana.

## 3. Checking that it works
- `npm test` – 15 logic/API tests; no database needed.
- `npm run smoke` – end-to-end check against the running server and real MySQL
  (start `npm run dev` in another terminal first).
- Or import `postman_collection.json` and run the requests from top to bottom
  (Patient login saves the token automatically).

## 4. Frontend
In `Patient/.env`: `VITE_API_URL=http://localhost:5000`
Restart the frontend's `npm run dev` after changing `.env`.

## Endpoints
| Method | URL | Use |
|---|---|---|
| POST | /api/patients/register | Sign up |
| POST | /api/patients/login | Log in → `{ token }` |
| GET | /api/patients/me | Profile (Bearer token) |
| GET | /api/appointments/calendar?month=YYYY-MM | **3.2.1** Status of every day in a month (`available`, `full`, `closed`, `past`, `too_far`) |
| GET | /api/appointments/availability?date=YYYY-MM-DD | **3.2.1** Time slots of a day, each `available: true/false` |
| POST | /api/appointments | **3.2.2** Book `{ date, time, reason }` → saved as `pending` |
| GET | /api/appointments?date=YYYY-MM-DD | **3.2.3** My appointments for that day, with status |
| GET | /api/appointments/days?month=YYYY-MM | **3.2.3** Which days in a month have my appointments |

All appointment endpoints need `Authorization: Bearer <token>`.

## How availability works
- **Clinic hours** come from the `clinic_schedule` table (one row per weekday time block;
  a weekday with no rows is closed). Edit the rows in phpMyAdmin to match the real clinic hours.
- **Closed dates** (holidays, leave) come from `clinic_closures`.
- A slot is **unavailable** when it already has a `pending` or `approved` appointment.
  A `rejected` appointment frees the slot again.
- Patients can book from **1 hour ahead** up to **60 days ahead** (see `RULES` in `src/lib/slots.js`).
  "Today" is always computed in Philippine time (Asia/Manila), whatever the server's clock says.
- **No double booking:** the slot is re-checked when the request is submitted, and the database
  itself also refuses a second active appointment for the same date and time (`uq_active_slot`),
  so two patients clicking at the same moment cannot both get it.
- The secretary module changes `appointments.status` from `pending` to `approved` / `rejected`.
