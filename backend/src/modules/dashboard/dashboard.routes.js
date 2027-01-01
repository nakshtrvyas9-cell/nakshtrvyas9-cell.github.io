import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { authorize } from '../../middleware/authorize.js'
import * as controller from './dashboard.controller.js'

const router = Router()
router.use(authenticate, authorize('ADMIN'))

router.get('/dashboard/stats', controller.stats)
router.get('/dashboard/revenue', controller.revenue)
router.get('/dashboard/appointments', controller.appointments)
router.get('/users', controller.users)
router.get('/inventory', controller.inventory)
router.get('/reports', controller.reports)

export default router
