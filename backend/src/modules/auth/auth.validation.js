import { z } from 'zod'

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(255)
export const phoneSchema = z.string().trim().regex(/^(03\d{2}-\d{7}|\+923\d{9}|\+?\d{7,15})$/, 'Enter a valid phone number')
export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128)

export const registerSchema = z.object({
  fullname: z.string().trim().min(2, 'Name is required').max(120).optional(),
  name: z.string().trim().min(2, 'Name is required').max(120).optional(),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema
}).refine(data => Boolean(data.fullname || data.name), {
  message: 'Name is required',
  path: ['name']
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false)
})

export const forgotPasswordSchema = z.object({
  email: emailSchema
})

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: passwordSchema
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema
})
