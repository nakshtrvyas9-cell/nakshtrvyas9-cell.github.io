import { prisma } from '../../config/prisma.js'
import { ApiError } from '../../utils/ApiError.js'
import { mapProductToUi } from '../../utils/mappers.js'
import { getPagination, buildMeta } from '../../utils/pagination.js'

export async function listProducts(query) {
  const { page, limit, skip, sortBy, sortOrder, search } = getPagination(query)
  const where = {
    ...(query.isActive !== undefined ? { isActive: query.isActive === 'true' } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } }
      ]
    } : {})
  }
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { [['name', 'quantity', 'createdAt'].includes(sortBy) ? sortBy : 'name']: sortOrder },
      skip,
      take: limit
    })
  ])
  return { data: rows.map(mapProductToUi), meta: buildMeta({ page, limit, total }) }
}

export async function getProduct(id) {
  const product = await prisma.product.findUnique({ where: { id } })
  if (!product) throw ApiError.notFound('Product not found')
  return mapProductToUi(product)
}

export async function createProduct(data) {
  const exists = await prisma.product.findUnique({ where: { sku: data.sku } })
  if (exists) throw ApiError.conflict('A product with this SKU already exists.')
  return mapProductToUi(await prisma.product.create({ data }))
}

export async function updateProduct(id, data) {
  await getProduct(id)
  return mapProductToUi(await prisma.product.update({ where: { id }, data }))
}

export async function deleteProduct(id) {
  await getProduct(id)
  await prisma.product.delete({ where: { id } })
  return { message: 'Product deleted.' }
}

export async function recordTransaction(productId, data, user) {
  return prisma.$transaction(async (tx) => {
    // Row-level lock prevents lost updates on concurrent stock movements.
    const rows = await tx.$queryRaw`
      SELECT id, quantity FROM "Product" WHERE id = ${productId}::uuid FOR UPDATE
    `
    if (!rows.length) throw ApiError.notFound('Product not found')
    const current = rows[0].quantity
    const delta = data.type === 'IN' ? data.quantity : -data.quantity
    const balanceAfter = current + delta
    if (balanceAfter < 0) throw ApiError.badRequest('Insufficient stock for this transaction.')

    await tx.product.update({ where: { id: productId }, data: { quantity: balanceAfter } })
    await tx.inventoryTransaction.create({
      data: {
        productId,
        staffProfileId: user.staffProfile?.id || null,
        userId: user.id,
        type: data.type,
        quantity: data.quantity,
        balanceAfter,
        note: data.note
      }
    })
    return mapProductToUi(await tx.product.findUnique({ where: { id: productId } }))
  })
}

export async function listTransactions(query) {
  const { page, limit, skip } = getPagination(query)
  const where = query.productId ? { productId: query.productId } : {}
  const [total, rows] = await Promise.all([
    prisma.inventoryTransaction.count({ where }),
    prisma.inventoryTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit
    })
  ])
  return { data: rows, meta: buildMeta({ page, limit, total }) }
}
