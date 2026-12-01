import { Router } from 'express';
import { createPatient } from '../controllers/patientController.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

router.post('/', asyncHandler(createPatient));

export default router;
