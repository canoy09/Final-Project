const REQUIRED_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['birthDate', 'Date of birth'],
  ['contact', 'Contact number'],
  ['barangay', 'Barangay'],
  ['city', 'City or municipality'],
  ['province', 'Province'],
  ['emergencyName', 'Emergency contact name'],
  ['emergencyContact', 'Emergency contact number']
];

const PHONE_REGEX = /^(09|\+639)\d{9}$/;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const BLOOD_TYPES = new Set(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
const SEX_VALUES = new Set(['Female', 'Male']);
const PREGNANT_VALUES = new Set(['yes', 'no']);

function isValidDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00`)) &&
    new Date(`${value}T00:00:00`).toISOString().slice(0, 10) === value;
}

export function validatePatient(body = {}) {
  const errors = {};

  for (const [field, label] of REQUIRED_FIELDS) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      errors[field] = `${label} is required.`;
    }
  }

  if (body.birthDate) {
    if (!isValidDate(body.birthDate)) {
      errors.birthDate = 'Enter a valid date of birth.';
    } else if (body.birthDate > new Date().toISOString().slice(0, 10)) {
      errors.birthDate = 'Date of birth cannot be in the future.';
    }
  }

  for (const field of ['contact', 'emergencyContact']) {
    if (body[field]) {
      const normalized = String(body[field]).replace(/[\s-]/g, '');
      if (!PHONE_REGEX.test(normalized)) {
        errors[field] = 'Use a Philippine mobile number such as 09171234567.';
      }
    }
  }

  if (body.email && !EMAIL_REGEX.test(String(body.email).trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (body.sex && !SEX_VALUES.has(body.sex)) {
    errors.sex = 'Sex must be Female or Male.';
  }

  if (body.bloodType && !BLOOD_TYPES.has(body.bloodType)) {
    errors.bloodType = 'Select a valid blood type.';
  }

  if (body.pregnant && !PREGNANT_VALUES.has(body.pregnant)) {
    errors.pregnant = 'Pregnant must be yes or no.';
  }

  if (body.lmp) {
    if (!isValidDate(body.lmp)) {
      errors.lmp = 'Enter a valid last menstrual period date.';
    } else if (body.lmp > new Date().toISOString().slice(0, 10)) {
      errors.lmp = 'Last menstrual period cannot be in the future.';
    }
  }

  if (body.pregnant === 'yes' && !body.lmp) {
    errors.lmp = 'Enter the last menstrual period for a pregnant patient.';
  }

  const maxLengths = {
    firstName: 80, middleName: 80, lastName: 80, civilStatus: 20,
    contact: 15, email: 120, street: 160, barangay: 80, city: 80,
    province: 80, emergencyName: 120, emergencyRelation: 40,
    emergencyContact: 15, allergies: 255
  };

  for (const [field, max] of Object.entries(maxLengths)) {
    if (body[field] != null && String(body[field]).length > max) {
      errors[field] = `This field must not exceed ${max} characters.`;
    }
  }

  return errors;
}
