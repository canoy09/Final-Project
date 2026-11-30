-- WBS 1.4.1 Follow-up check-up scheduling.
-- Additive only: preserves all existing clinic tables and records.
USE obgyne_clinic;

CREATE TABLE IF NOT EXISTS follow_up_appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  patient_id INT UNSIGNED NOT NULL,
  previous_checkup_id INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  reason VARCHAR(500) NULL,
  notes TEXT NULL,
  status ENUM('scheduled','completed','cancelled') NOT NULL DEFAULT 'scheduled',
  created_by_admin_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  active_slot VARCHAR(32) GENERATED ALWAYS AS (
    CASE WHEN status = 'scheduled'
      THEN CONCAT(appointment_date, ' ', appointment_time)
      ELSE NULL END
  ) STORED,
  UNIQUE KEY uq_follow_up_active_slot (active_slot),
  INDEX idx_follow_up_date_status (appointment_date, status),
  INDEX idx_follow_up_patient_date (patient_id, appointment_date),
  CONSTRAINT fk_follow_up_patient FOREIGN KEY (patient_id)
    REFERENCES patients(id) ON DELETE CASCADE,
  CONSTRAINT fk_follow_up_checkup FOREIGN KEY (previous_checkup_id)
    REFERENCES checkups(id) ON DELETE CASCADE,
  CONSTRAINT fk_follow_up_admin FOREIGN KEY (created_by_admin_id)
    REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
