import { prisma } from '../src/config/prisma.js'
import { hashPassword } from '../src/utils/password.js'
import { DAY_NAMES } from '../src/config/constants.js'

// Mirrors the existing frontend catalog (src/data/services.js) and seeded staff
// (src/Context/StaffContext.jsx) so the UI keeps its exact data after backend integration.
const SERVICE_CATALOG = [
  {
    category: 'Hair Services',
    items: [
      ['Haircut', 30, 30], ['Beard Trim', 15, 20], ['Shave', 20, 30],
      ['Hair Color', 60, 60], ['Mustache Trim', 10, 15], ['Wash & Blowout', 40, 45]
    ]
  },
  {
    category: 'Skin',
    items: [
      ['Bodyshop Facial', 30, 45], ['Janseen Facial', 15, 30], ['Herbal Facial', 20, 30],
      ['Gold Facial', 60, 60], ['Face Steam', 10, 20], ['Full Body Massage', 40, 60]
    ]
  },
  {
    category: 'Wax & Threading',
    items: [
      ['Eyebrow Threading', 12, 15], ['Full Face Threading', 25, 30], ['Chest Wax', 35, 30],
      ['Back Wax', 40, 40], ['Arm Wax', 30, 30], ['Leg Wax', 45, 45]
    ]
  },
  {
    category: 'Hair Styling',
    items: [
      ['Keratin Treatment', 120, 120], ['Hair Spa', 50, 60], ['Deep Conditioning', 35, 45],
      ['Scalp Treatment', 40, 45], ['Hair Straightening', 80, 90], ['Special Event Styling', 60, 60]
    ]
  }
]

const STAFF_SEED = [
  {
    name: 'John Doe',
    email: 'john@elegancesalon.com',
    phone: '+1234567890',
    jobTitle: 'Senior Stylist',
    specialties: ['Haircut', 'Hair Color', 'Beard Trim'],
    rating: 4.8,
    experience: '5 years',
    commissionRate: 0.4,
    schedule: {
      monday: ['09:00', '17:00'], tuesday: ['09:00', '15:00'], wednesday: ['09:00', '15:00'],
      thursday: ['09:00', '17:00'], friday: ['09:00', '17:00'], saturday: ['08:00', '16:00'], sunday: null
    }
  },
  {
    name: 'Jane Smith',
    email: 'jane@elegancesalon.com',
    phone: '+1234567891',
    jobTitle: 'Color Specialist',
    specialties: ['Hair Color', 'Highlights', 'Balayage'],
    rating: 4.9,
    experience: '7 years',
    commissionRate: 0.45,
    schedule: {
      monday: ['10:00', '18:00'], tuesday: ['10:00', '18:00'], wednesday: ['10:00', '18:00'],
      thursday: ['10:00', '18:00'], friday: ['10:00', '18:00'], saturday: ['09:00', '17:00'], sunday: null
    }
  },
  {
    name: 'Mike Ross',
    email: 'mike@elegancesalon.com',
    phone: '+1234567892',
    jobTitle: 'Senior Barber',
    specialties: ['Haircut', 'Beard Trim', 'Shaving'],
    rating: 4.6,
    experience: '2 years',
    commissionRate: 0.3,
    schedule: {
      monday: ['11:00', '19:00'], tuesday: ['11:00', '19:00'], wednesday: ['11:00', '19:00'],
      thursday: ['11:00', '19:00'], friday: ['11:00', '19:00'], saturday: ['10:00', '18:00'], sunday: null
    }
  },
  {
    name: 'Osman Ahmed',
    email: 'osman@elegancesalon.com',
    phone: '+1234567893',
    jobTitle: 'Makeup Artist',
    specialties: ['Facial', 'Makeup', 'Eyebrow Shaping'],
    rating: 4.7,
    experience: '4 years',
    commissionRate: 0.35,
    schedule: {
      monday: ['09:00', '14:00'], tuesday: ['09:00', '14:00'], wednesday: ['09:00', '14:00'],
      thursday: ['09:00', '14:00'], friday: ['09:00', '14:00'], saturday: null, sunday: null
    }
  }
]

const PRODUCT_SEED = [
  { name: 'Premium Shampoo', sku: 'ELG-SHMP-001', category: 'Hair Care', unitPriceMinor: 1500, quantity: 85, reorderLevel: 15 },
  { name: 'Matte Wax', sku: 'ELG-WAX-002', category: 'Styling', unitPriceMinor: 1200, quantity: 35, reorderLevel: 15 },
  { name: 'Beard Oil', sku: 'ELG-OIL-003', category: 'Beard Care', unitPriceMinor: 1800, quantity: 12, reorderLevel: 15 },
  { name: 'Hair Color Dye', sku: 'ELG-DYE-004', category: 'Color', unitPriceMinor: 2500, quantity: 5, reorderLevel: 15 }
]

const REVIEW_SEED = [
  { authorName: 'Ahsan Khan', service: 'Haircut', rating: 5, comment: 'Best haircut in town. The attention to detail is unmatched.' },
  { authorName: 'Bilal Ahmed', service: 'Beard Trim', rating: 5, comment: 'Clean, sharp, and a relaxing experience every single time.' },
  { authorName: 'Usman Tariq', service: 'Facial', rating: 5, comment: 'Professional service and a very calm atmosphere.' },
  { authorName: 'Hamza Ali', service: 'Hair Color', rating: 4, comment: 'Great result and friendly staff. Will definitely return.' }
]

async function main() {
  const adminPassword = await hashPassword('admin')
  const staffPassword = await hashPassword('staff123')

  await prisma.user.upsert({
    where: { email: 'admin@admin.com' },
    update: { name: 'Admin User', role: 'ADMIN', passwordHash: adminPassword, isActive: true },
    create: {
      name: 'Admin User', email: 'admin@admin.com', phone: '+923001234567',
      passwordHash: adminPassword, role: 'ADMIN'
    }
  })

  const services = []
  for (const group of SERVICE_CATALOG) {
    for (const [name, price, durationMinutes] of group.items) {
      services.push(await prisma.service.upsert({
        where: { name },
        update: { category: group.category, priceMinor: price * 100, durationMinutes, isActive: true },
        create: {
          name, category: group.category, priceMinor: price * 100,
          durationMinutes, currency: 'USD', isActive: true
        }
      }))
    }
  }

  for (const member of STAFF_SEED) {
    const user = await prisma.user.upsert({
      where: { email: member.email },
      update: { name: member.name, phone: member.phone, passwordHash: staffPassword, isActive: true, role: 'STAFF' },
      create: {
        name: member.name, email: member.email, phone: member.phone,
        passwordHash: staffPassword, role: 'STAFF'
      }
    })

    const profile = await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: {
        jobTitle: member.jobTitle,
        specialties: member.specialties,
        rating: member.rating,
        experience: member.experience,
        commissionRate: member.commissionRate,
        status: 'ACTIVE'
      },
      create: {
        id: user.id,
        userId: user.id,
        jobTitle: member.jobTitle,
        specialties: member.specialties,
        rating: member.rating,
        experience: member.experience,
        commissionRate: member.commissionRate,
        status: 'ACTIVE'
      }
    })

    await prisma.staffAvailability.deleteMany({ where: { staffProfileId: profile.id } })
    const availability = DAY_NAMES.flatMap((_, dayOfWeek) => {
      const slot = member.schedule[DAY_NAMES[dayOfWeek]]
      return slot ? [{ staffProfileId: profile.id, dayOfWeek, startTime: slot[0], endTime: slot[1], isAvailable: true }] : []
    })
    if (availability.length) {
      await prisma.staffAvailability.createMany({ data: availability })
    }

    const matchedServices = services.filter(s =>
      member.specialties.some(spec => {
        const a = spec.toLowerCase()
        const b = s.name.toLowerCase()
        return a === b || a.startsWith(b) || b.startsWith(a) ||
          (a === 'shaving' && b === 'shave') || (a === 'facial' && b.includes('facial'))
      })
    )
    await prisma.staffService.deleteMany({ where: { staffProfileId: profile.id } })
    if (matchedServices.length) {
      await prisma.staffService.createMany({
        data: matchedServices.map(s => ({ staffProfileId: profile.id, serviceId: s.id })),
        skipDuplicates: true
      })
    }
  }

  for (const product of PRODUCT_SEED) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: product,
      create: product
    })
  }

  const existingReviews = await prisma.review.count()
  if (existingReviews === 0) {
    await prisma.review.createMany({ data: REVIEW_SEED })
  }

  console.log('Seed complete: 1 admin, 4 staff, 24 services, 4 products, 4 reviews.')
  console.log('Demo logins: admin@admin.com / admin  |  john@elegancesalon.com / staff123')
}

main()
  .catch(err => { console.error('Seed failed:', err); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
