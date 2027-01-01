import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import {
  createProductSchema, updateProductSchema, transactionSchema
} from './inventory.validation.js'
import * as controller from './inventory.controller.js'

const router = Router()
router.use(authenticate)

router.get('/', authorize('ADMIN', 'STAFF'), controller.list)
router.get('/transactions', authorize('ADMIN', 'STAFF'), controller.transactions)
router.get('/:id', authorize('ADMIN', 'STAFF'), controller.getOne)
router.post('/', authorize('ADMIN'), validate(createProductSchema), controller.create)
router.patch('/:id', authorize('ADMIN'), validate(updateProductSchema), controller.update)
router.delete('/:id', authorize('ADMIN'), controller.remove)
router.post('/:id/transactions', authorize('ADMIN', 'STAFF'), validate(transactionSchema), controller.transact)

export default router
