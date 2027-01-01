import { Router } from 'express'
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { ApiError } from '../../utils/ApiError.js'
import {
  createStaffSchema, updateStaffSchema,
  availabilityBulkSchema
} from './staff.validation.js'
import * as controller from './staff.controller.js'

const router = Router()
router.use(optionalAuthenticate)

const canManageStaff = (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized())
  if (req.user.role === 'ADMIN') return next()
  if (req.user.role === 'STAFF' && req.user.staffProfile?.id === req.params.id) return next()
  return next(ApiError.forbidden())
}

router.get('/', controller.list)
router.get('/:id', controller.getOne)
router.post('/', authenticate, authorize('ADMIN'), validate(createStaffSchema), controller.create)
const restrictSelfUpdate = (req, _res, next) => {
  if (req.user.role === 'STAFF') {
    delete req.body.status
    delete req.body.rating
    delete req.body.commission
    delete req.body.jobTitle
    delete req.body.email
  }
  next()
}

router.patch('/:id', authenticate, canManageStaff, restrictSelfUpdate, validate(updateStaffSchema), controller.update)
router.delete('/:id', authenticate, authorize('ADMIN'), controller.remove)
router.get('/:id/appointments', authenticate, canManageStaff, controller.getAppointments)
router.put('/:id/availability', authenticate, canManageStaff, validate(availabilityBulkSchema), controller.updateAvailability)

export default router
