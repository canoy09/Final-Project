import pool from '../config/db.js';

try {
  const [rows] = await pool.query('SELECT DATABASE() AS databaseName, 1 AS connected');
  console.log('MySQL connection successful:', rows[0]);
} catch (error) {
  console.error('MySQL connection failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
