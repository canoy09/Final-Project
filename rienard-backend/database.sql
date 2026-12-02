-- I-import sa phpMyAdmin (XAMPP) o i-run sa SQL tab
CREATE DATABASE IF NOT EXISTS obgyne_clinic
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE obgyne_clinic;

-- Account ng pasyente
CREATE TABLE IF NOT EXISTS patients (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Linked profile ng pasyente
CREATE TABLE IF NOT EXISTS patient_profiles (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  patient_id INT UNSIGNED NOT NULL UNIQUE,
  first_name VARCHAR(80)  NOT NULL,
  last_name  VARCHAR(80)  NOT NULL,
  phone      VARCHAR(20)  NOT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);


-- =====================================================================
-- 3.2 APPOINTMENT SCHEDULING
-- Safe to re-import: existing patient data is not touched.
-- =====================================================================

-- Weekly clinic hours. One row = one block of time on one weekday.
-- A lunch break is simply two rows (morning block + afternoon block).
-- day_of_week: 0 = Sunday ... 6 = Saturday. A day with no rows is closed.
CREATE TABLE IF NOT EXISTS clinic_schedule (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  day_of_week  TINYINT UNSIGNED NOT NULL,
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  slot_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  INDEX idx_schedule_day (day_of_week)
);

-- Dates the clinic is closed (holidays, leave, etc.)
CREATE TABLE IF NOT EXISTS clinic_closures (
  closure_date DATE PRIMARY KEY,
  reason       VARCHAR(150) NOT NULL
);

-- Appointment requests. New requests start as 'pending';
-- the secretary module later changes them to 'approved' or 'rejected'.
CREATE TABLE IF NOT EXISTS appointments (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  patient_id       INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time TIME NOT NULL,
  reason           VARCHAR(500) NOT NULL,
  status           ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  -- Double-booking guard enforced by the database itself:
  -- pending/approved rows get slot_active = 1, rejected rows get NULL.
  -- The UNIQUE key below therefore allows only ONE pending/approved
  -- appointment per date+time, while rejected ones free the slot again.
  slot_active TINYINT GENERATED ALWAYS AS (IF(status = 'rejected', NULL, 1)) STORED,
  UNIQUE KEY uq_active_slot (appointment_date, appointment_time, slot_active),

  INDEX idx_patient_date (patient_id, appointment_date),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Starter clinic hours (only inserted when the table is empty).
-- EDIT THESE to match the clinic's real schedule.
INSERT INTO clinic_schedule (day_of_week, start_time, end_time, slot_minutes)
SELECT t.d, t.s, t.e, t.m FROM (
  SELECT 1 AS d, TIME('09:00:00') AS s, TIME('12:00:00') AS e, 30 AS m UNION ALL
  SELECT 1, TIME('13:00:00'), TIME('17:00:00'), 30 UNION ALL
  SELECT 2, TIME('09:00:00'), TIME('12:00:00'), 30 UNION ALL
  SELECT 2, TIME('13:00:00'), TIME('17:00:00'), 30 UNION ALL
  SELECT 3, TIME('09:00:00'), TIME('12:00:00'), 30 UNION ALL
  SELECT 3, TIME('13:00:00'), TIME('17:00:00'), 30 UNION ALL
  SELECT 4, TIME('09:00:00'), TIME('12:00:00'), 30 UNION ALL
  SELECT 4, TIME('13:00:00'), TIME('17:00:00'), 30 UNION ALL
  SELECT 5, TIME('09:00:00'), TIME('12:00:00'), 30 UNION ALL
  SELECT 5, TIME('13:00:00'), TIME('17:00:00'), 30 UNION ALL
  SELECT 6, TIME('09:00:00'), TIME('12:00:00'), 30
) AS t
WHERE NOT EXISTS (SELECT 1 FROM clinic_schedule);

-- Starter closures (ignored if they already exist)
INSERT IGNORE INTO clinic_closures (closure_date, reason) VALUES
  ('2026-12-25', 'Christmas Day'),
  ('2026-12-30', 'Rizal Day'),
  ('2026-12-31', 'New Year''s Eve'),
  ('2027-01-01', 'New Year''s Day');
