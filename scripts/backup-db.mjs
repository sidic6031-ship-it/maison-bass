import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function runBackup() {
  const [
    shops,
    products,
    movements,
    transfers,
    sales,
    orders,
    customers,
    affiliates,
    registerSessions,
    abandonedCarts,
    payments,
    users,
  ] = await Promise.all([
    prisma.shop.findMany(),
    prisma.product.findMany(),
    prisma.movement.findMany(),
    prisma.stockTransfer.findMany(),
    prisma.sale.findMany(),
    prisma.order.findMany(),
    prisma.customer.findMany(),
    prisma.affiliateCode.findMany(),
    prisma.cashRegisterSession.findMany(),
    prisma.abandonedCart.findMany(),
    prisma.paymentTransaction.findMany(),
    prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, createdAt: true, updatedAt: true },
    }),
  ])

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupDir = join(process.cwd(), 'backups')
  await mkdir(backupDir, { recursive: true })

  const filePath = join(backupDir, `maison-bass-backup-${stamp}.json`)
  const payload = {
    createdAt: new Date().toISOString(),
    counts: {
      shops: shops.length,
      products: products.length,
      movements: movements.length,
      transfers: transfers.length,
      sales: sales.length,
      orders: orders.length,
      customers: customers.length,
      affiliates: affiliates.length,
      registerSessions: registerSessions.length,
      abandonedCarts: abandonedCarts.length,
      payments: payments.length,
      users: users.length,
    },
    data: {
      shops,
      products,
      movements,
      transfers,
      sales,
      orders,
      customers,
      affiliates,
      registerSessions,
      abandonedCarts,
      payments,
      users,
    },
  }

  await writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8')
  console.log(`Sauvegarde créée : ${filePath}`)
}

runBackup()
  .catch((err) => {
    console.error('Échec de la sauvegarde :', err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
