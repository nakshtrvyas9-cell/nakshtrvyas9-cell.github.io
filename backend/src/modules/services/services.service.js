import { prisma } from '../../config/prisma.js'
import { ApiError } from '../../utils/ApiError.js'
import { mapServiceToUi } from '../../utils/mappers.js'
import { getPagination, buildMeta } from '../../utils/pagination.js'

const serviceInclude = { staffServices: { include: { staffProfile: { include: { user: true, availability: true } } } } }

export async function listServices(query) {
  const { page, limit, skip, sortBy, sortOrder, search } = getPagination(query)
  const where = {
    ...(query.category ? { category: { equals: query.category, mode: 'insensitive' } } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive === 'true' } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } }
      ]
    } : {})
  }
  const [total, rows] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      orderBy: { [['name', 'category', 'priceMinor', 'createdAt'].includes(sortBy) ? sortBy : 'name']: sortOrder },
      skip,
      take: limit,
      include: serviceInclude
    })
  ])
  return { data: rows.map(s => mapServiceToUi(s, true)), meta: buildMeta({ page, limit, total }) }
}

export async function getService(id) {
  const service = await prisma.service.findUnique({ where: { id }, include: serviceInclude })
  if (!service) throw ApiError.notFound('Service not found')
  return mapServiceToUi(service, true)
}

export async function createService(data) {
  const service = await prisma.service.create({ data, include: serviceInclude })
  return mapServiceToUi(service, true)
}

export async function updateService(id, data) {
  await getService(id)
  const service = await prisma.service.update({ where: { id }, data, include: serviceInclude })
  return mapServiceToUi(service, true)
}

export async function deleteService(id) {
  await getService(id)
  const usage = await prisma.appointmentItem.count({ where: { serviceId: id } })
  if (usage > 0) {
    await prisma.service.update({ where: { id }, data: { isActive: false } })
    return { softDeleted: true, message: 'Service deactivated because it has booking history.' }
  }
  await prisma.service.delete({ where: { id } })
  return { softDeleted: false, message: 'Service deleted.' }
}
