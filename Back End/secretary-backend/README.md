# OB-GYNE Clinic — Patient Registration Backend (WBS 2.2.1)

This Express API implements the WBS requirement to validate patient details, detect duplicate patients, save the patient profile and initial health information, and generate a unique patient ID.

## Existing database expected

- Database: `obgyne_clinic`
- Table: `patients`
- Columns expected: `id`, `patient_code`, `first_name`, `middle_name`, `last_name`, `birth_date`, `sex`, `civil_status`, `contact`, `email`, `street`, `barangay`, `city`, `province`, `emergency_name`, `emergency_relation`, `emergency_contact`, `blood_type`, `pregnant`, `lmp`, `allergies`, `history`, `created_at`.

The code follows the table structure supplied for this project. It does not create or drop tables.

## 1. Install and configure

Start MySQL in XAMPP. From this backend folder:

```bash
npm install
cp .env.example .env
```

Edit `.env` with your local XAMPP credentials. The defaults assume `root`, an empty password, database `obgyne_clinic`, and MySQL port `3306`.

## 2. Test database connection

```bash
npm run test:db
```

Expected message includes `MySQL connection successful`.

## 3. Start API

```bash
npm run dev
```

API base URL: `http://localhost:3000`

Health check: `GET http://localhost:3000/api/health`

Registration: `POST http://localhost:3000/api/patients`

## 4. Frontend

The supplied React form already posts to `http://localhost:3000/api/patients` and expects a `201` response with a `patient` object. The API accepts its camelCase fields.

If your Vite frontend uses a different origin/port, add it to `FRONTEND_URL` in `.env`, comma-separated if necessary. Example:

```env
FRONTEND_URL=http://localhost:5173,http://localhost:5174
```

Restart the backend after changing `.env`.

## 5. Postman test

Method: `POST`

URL: `http://localhost:3000/api/patients`

Header: `Content-Type: application/json`

Example body:

```json
{
  "firstName": "Sample",
  "middleName": "",
  "lastName": "Patient",
  "birthDate": "1995-04-12",
  "sex": "Female",
  "civilStatus": "Single",
  "contact": "09171234567",
  "email": "sample@example.com",
  "street": "12 Sample Street",
  "barangay": "Poblacion",
  "city": "Calaca",
  "province": "Batangas",
  "emergencyName": "Sample Contact",
  "emergencyRelation": "Sibling",
  "emergencyContact": "09181234567",
  "bloodType": "O+",
  "pregnant": "no",
  "lmp": "",
  "allergies": "",
  "history": ""
}
```

Successful response: HTTP `201`, JSON includes `success: true` and `patient.patientId`.

Duplicate rule: same first name + last name + birth date returns HTTP `409`.

Validation failure: HTTP `400` with field-level `errors`.

## Notes

- Patient code format: `OBG-YYYY-000001`, generated using the new row's auto-increment ID.
- The initial health information is stored in the existing `patients` table's health columns.
- SQL queries are parameterized.
- Registration uses a transaction.
- This is a local development scaffold. Before deployment, add authentication/authorization, HTTPS, secure secret management, backups, and appropriate privacy/security controls for sensitive medical data.
