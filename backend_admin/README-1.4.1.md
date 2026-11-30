# Obgyne Clinic Management System — WBS 1.4.1

This update adds follow-up check-up scheduling to the supplied 1.1.1–1.3.2 project.

## Safety / compatibility
- This is an additive update. Existing admin authentication, appointments, patients, medical histories, check-ups, and audit history are retained.
- The new table is `follow_up_appointments`; the migration does not drop, rename, or rewrite existing tables.
- Existing `/api/appointments` now includes scheduled follow-ups in the same schedule response.
- The new endpoints require the existing admin bearer token.

## Database migration (XAMPP / phpMyAdmin)
1. Back up the `obgyne_clinic` database first (Export → Quick → SQL).
2. Open phpMyAdmin and select the `obgyne_clinic` database.
3. Import `database/1.4.1_follow_up_checkups.sql`.
4. Confirm that `follow_up_appointments` appears in the table list.
5. Do not re-import or replace your existing database schema. This migration is additive.

The migration assumes the existing 1.3.1 tables `patients` and `checkups`, and the existing `admins` table are already installed.

## Backend setup
Run commands from the backend folder containing `package.json`:
```bash
npm install
npm run dev
```
Keep your existing `.env` file and JWT secret. Do not replace it with `.env.example`.
Defaults for generated time slots are 08:00–17:00 in 30-minute intervals. Configure these optional values in `.env` if the clinic uses different hours:
```env
CLINIC_START_HOUR=8
CLINIC_END_HOUR=17
CLINIC_SLOT_MINUTES=30
CLINIC_TIME_ZONE=Asia/Manila
```
Restart the backend after changing `.env`.

## API
All routes below require an authenticated **doctor** account using `Authorization: Bearer <doctor-token>`, consistent with the existing confidential patient-record routes.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/follow-ups/availability?date=YYYY-MM-DD` | Returns offered slots and availability |
| POST | `/api/follow-ups` | Creates a follow-up linked to a patient and previous check-up |
| GET | `/api/follow-ups?date=YYYY-MM-DD` | Lists follow-ups, optionally filtered by date |
| GET | `/api/appointments?date=YYYY-MM-DD` | Shared clinic schedule, including follow-ups |

### Create request
```json
{
  "patientId": 1,
  "previousCheckupId": 1,
  "date": "2027-01-15",
  "time": "09:00",
  "reason": "Follow-up after previous consultation",
  "notes": "Bring previous laboratory results"
}
```
Successful creation returns HTTP 201. A booked slot returns HTTP 409. Invalid data returns HTTP 400. The patient/check-up relationship is verified by the server; the browser cannot attach a check-up belonging to another patient.

## Frontend
The patient record page now shows a **Schedule follow-up** action for each previous check-up. It opens a form with live availability, date/time selection, a review panel, confirmation, and success/error feedback. After saving, the patient record reloads and the follow-up appears in the clinic schedule.

## Postman
Import `postman/Obgyne-Backend-1.4.1-Follow-Up-Checkups.postman_collection.json`.
1. Set `baseUrl` if needed.
2. Run the login request and set valid credentials in its body; the token is saved automatically when the response contains `token`.
3. Set `patientId` and `previousCheckupId` to real IDs from your database.
4. Choose a future date and a time not already booked.
5. Run availability, create, list, schedule verification, and duplicate-slot test.

The login request intentionally contains placeholder credentials. Replace them with your existing admin account; do not share real credentials in screenshots or source control.

## Important test notes
- Existing appointment conflicts are checked for pending and approved appointments.
- A follow-up must reference an existing check-up belonging to the selected patient.
- Slot availability is checked again during submission; the unique active-slot key protects against duplicate follow-ups.
- Existing follow-ups with status `completed` or `cancelled` do not reserve an active slot.
