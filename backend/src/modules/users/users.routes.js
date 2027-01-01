import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { updateProfileSchema } from './users.validation.js'
import * as controller from './users.controller.js'

const router = Router()
router.use(authenticate)

router.get('/me', controller.getMe)
router.patch('/me', validate(updateProfileSchema), controller.patchMe)
router.get('/me/appointments', controller.getMyBookings)

export default router
