import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js'
import { authRateLimit } from '../../middleware/security.js'
import {
  registerSchema, loginSchema, forgotPasswordSchema,
  resetPasswordSchema, changePasswordSchema
} from './auth.validation.js'
import * as controller from './auth.controller.js'

const router = Router()

router.post('/register', authRateLimit, validate(registerSchema), controller.register)
router.post('/login', authRateLimit, validate(loginSchema), controller.login)
router.post('/logout', controller.logout)
router.get('/me', authenticate, controller.me)
router.get('/session', optionalAuthenticate, controller.session)
router.post('/forgot-password', authRateLimit, validate(forgotPasswordSchema), controller.forgotPassword)
router.post('/reset-password', authRateLimit, validate(resetPasswordSchema), controller.reset)
router.post('/change-password', authenticate, validate(changePasswordSchema), controller.changeOwnPassword)

export default router
