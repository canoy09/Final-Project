import pool from '../config/db.js';
import {
  findDuplicatePatient,
  insertPatient,
  updatePatientCode,
  getPatientById
} from '../models/patientModel.js';
import { generatePatientCode } from '../utils/generatePatientCode.js';

export class DuplicatePatientError extends Error {
  constructor(existing) {
    super('A patient with the same first name, last name, and birth date already exists.');
    this.name = 'DuplicatePatientError';
    this.statusCode = 409;
    this.existing = existing;
  }
}

export async function registerPatient(patientData) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const duplicate = await findDuplicatePatient(connection, patientData);
    if (duplicate) {
      const fullName = [
        duplicate.first_name,
        duplicate.middle_name,
        duplicate.last_name
      ].filter(Boolean).join(' ');

      throw new DuplicatePatientError({
        name: fullName,
        patientId: duplicate.patient_code || `OBG-${new Date().getFullYear()}-${String(duplicate.id).padStart(6, '0')}`
      });
    }

    const id = await insertPatient(connection, patientData);
    const patientCode = generatePatientCode(id);
    await updatePatientCode(connection, id, patientCode);

    await connection.commit();

    const patient = await getPatientById(id);
    return {
      id: patient.id,
      patientId: patient.patient_code,
      firstName: patient.first_name,
      middleName: patient.middle_name,
      lastName: patient.last_name,
      birthDate: patient.birth_date,
      sex: patient.sex,
      civilStatus: patient.civil_status,
      contact: patient.contact,
      email: patient.email,
      street: patient.street,
      barangay: patient.barangay,
      city: patient.city,
      province: patient.province,
      emergencyName: patient.emergency_name,
      emergencyRelation: patient.emergency_relation,
      emergencyContact: patient.emergency_contact,
      bloodType: patient.blood_type,
      pregnant: patient.pregnant,
      lmp: patient.lmp,
      allergies: patient.allergies,
      history: patient.history,
      createdAt: patient.created_at
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
