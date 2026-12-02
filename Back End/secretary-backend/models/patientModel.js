import pool from '../config/db.js';

export async function findDuplicatePatient(connection, { firstName, lastName, birthDate }) {
  const [rows] = await connection.execute(
    `SELECT id, patient_code, first_name, middle_name, last_name, birth_date
       FROM patients
      WHERE LOWER(TRIM(first_name)) = LOWER(TRIM(?))
        AND LOWER(TRIM(last_name)) = LOWER(TRIM(?))
        AND birth_date = ?
      LIMIT 1`,
    [firstName, lastName, birthDate]
  );
  return rows[0] || null;
}

export async function insertPatient(connection, patient) {
  const sql = `
    INSERT INTO patients (
      patient_code, first_name, middle_name, last_name, birth_date, sex,
      civil_status, contact, email, street, barangay, city, province,
      emergency_name, emergency_relation, emergency_contact, blood_type,
      pregnant, lmp, allergies, history
    ) VALUES (
      NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `;

  const values = [
    patient.firstName.trim(),
    patient.middleName || null,
    patient.lastName.trim(),
    patient.birthDate,
    patient.sex || 'Female',
    patient.civilStatus || null,
    patient.contact.replace(/[\s-]/g, ''),
    patient.email || null,
    patient.street || null,
    patient.barangay.trim(),
    patient.city.trim(),
    patient.province.trim(),
    patient.emergencyName.trim(),
    patient.emergencyRelation || null,
    patient.emergencyContact.replace(/[\s-]/g, ''),
    patient.bloodType || null,
    patient.pregnant || null,
    patient.lmp || null,
    patient.allergies || null,
    patient.history || null
  ];

  const [result] = await connection.execute(sql, values);
  return result.insertId;
}

export async function updatePatientCode(connection, id, code) {
  await connection.execute(
    'UPDATE patients SET patient_code = ? WHERE id = ?',
    [code, id]
  );
}

export async function getPatientById(id) {
  const [rows] = await pool.execute(
    `SELECT id, patient_code, first_name, middle_name, last_name, birth_date,
            sex, civil_status, contact, email, street, barangay, city, province,
            emergency_name, emergency_relation, emergency_contact, blood_type,
            pregnant, lmp, allergies, history, created_at
       FROM patients
      WHERE id = ?
      LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}
