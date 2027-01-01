import { Router } from 'express'
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import {
  createAppointmentSchema, availabilityQuerySchema,
  listAppointmentsQuerySchema, updateAppointmentSchema,
  cancelAppointmentSchema, rescheduleAppointmentSchema
} from './appointments.validation.js'
import * as controller from './appointments.controller.js'

const router = Router()
router.use(optionalAuthenticate)

router.get('/availability', validate(availabilityQuerySchema, 'query'), controller.availability)
router.get('/', authenticate, validate(listAppointmentsQuerySchema, 'query'), controller.list)
router.post('/', validate(createAppointmentSchema), controller.create)
router.get('/:id', authenticate, controller.getOne)
router.patch('/:id', authenticate, validate(updateAppointmentSchema), controller.update)
router.post('/:id/cancel', authenticate, validate(cancelAppointmentSchema), controller.cancel)
router.post('/:id/reschedule', authenticate, validate(rescheduleAppointmentSchema), controller.reschedule)
router.delete('/:id', authenticate, controller.remove)

export default router
