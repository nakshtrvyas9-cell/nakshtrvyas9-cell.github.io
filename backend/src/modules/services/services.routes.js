import { Router } from 'express'
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { createServiceSchema, updateServiceSchema } from './services.validation.js'
import * as controller from './services.controller.js'

const router = Router()
router.use(optionalAuthenticate)

router.get('/', controller.list)
router.get('/:id', controller.getOne)
router.post('/', authenticate, authorize('ADMIN'), validate(createServiceSchema), controller.create)
router.patch('/:id', authenticate, authorize('ADMIN'), validate(updateServiceSchema), controller.update)
router.delete('/:id', authenticate, authorize('ADMIN'), controller.remove)

export default router
