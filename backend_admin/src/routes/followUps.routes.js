const express = require('express')
const { requireAuth, requireRole } = require('../middleware/auth')
const { availability, createFollowUp, listFollowUps } = require('../controllers/followUps.controller')
const router = express.Router()
router.use(requireAuth, requireRole('doctor'))
router.get('/availability', availability)
router.get('/', listFollowUps)
router.post('/', createFollowUp)
module.exports = router
