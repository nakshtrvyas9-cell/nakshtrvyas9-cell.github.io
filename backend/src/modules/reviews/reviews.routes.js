import { Router } from 'express'
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import { createReviewSchema, updateReviewSchema } from './reviews.validation.js'
import * as controller from './reviews.controller.js'

const router = Router()
router.use(optionalAuthenticate)

router.get('/', controller.list)
router.post('/', authenticate, validate(createReviewSchema), controller.create)
router.patch('/:id', authenticate, validate(updateReviewSchema), controller.update)
router.delete('/:id', authenticate, controller.remove)

export default router
