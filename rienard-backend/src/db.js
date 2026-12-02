import mysql from 'mysql2/promise'

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'obgyne_clinic',
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE/TIME as plain strings ('2026-12-01', '09:00:00') so time zones can't shift a date
  dateStrings: true,
})
