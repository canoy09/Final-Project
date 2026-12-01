import { registerPatient, DuplicatePatientError } from '../services/patientService.js';
import { validatePatient } from '../utils/validatePatient.js';

export async function createPatient(req, res, next) {
  try {
    const errors = validatePatient(req.body);

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Please check the patient information.',
        errors
      });
    }

    const patient = await registerPatient(req.body);

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully.',
      patient
    });
  } catch (error) {
    if (error instanceof DuplicatePatientError) {
      return res.status(409).json({
        success: false,
        error: error.message,
        existing: error.existing
      });
    }
    return next(error);
  }
}
