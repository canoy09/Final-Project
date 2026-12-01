import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import patientRoutes from './routes/patientRoutes.js';
import pool from './config/db.js';


dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

const allowedOrigins = (
  process.env.FRONTEND_URL || 'http://localhost:5174'
)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
      return callback(null, true);
    }
    callback(new Error('This origin is not allowed by the CORS policy.'));
  },
}));

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'API and database are available.' });
  } catch (error) {
    next(error);
  }
});

app.use('/api/patients', patientRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'API endpoint not found.' });
});

app.use((error, req, res, next) => {
  console.error(error);

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      error: 'A record with a duplicate unique value already exists.'
    });
  }

  const status = error.message?.includes('CORS policy') ? 403 : 500;
  return res.status(status).json({
    success: false,
    error: status === 403 ? error.message : 'An unexpected server error occurred.'
  });
});

app.listen(PORT, () => {
  console.log(`OB-GYNE backend running at http://localhost:${PORT}`);

  // Test MySQL connection
const testDatabaseConnection = async () => {
    try {
        const connection = await pool.getConnection();

        console.log(' MySQL Database Connected Successfully!');

        connection.release();
    } catch (error) {
        console.error(' MySQL Connection Failed:', error.message);
    }
};

testDatabaseConnection();
});
