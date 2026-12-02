import { api } from './api.js'

export const getProfile = () => api('/api/patients/me')
