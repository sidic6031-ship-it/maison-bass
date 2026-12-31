import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function runBackup() {
  const [shops, products, movements, sales, orders, customers, payments, users] = await Promise.all([
    prisma.shop.findMany(),
    prisma.product.findMany(),
    prisma.movement.findMany(),
    prisma.sale.findMany(),
    prisma.order.findMany(),
    prisma.customer.findMany(),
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
      sales: sales.length,
      orders: orders.length,
      customers: customers.length,
      payments: payments.length,
      users: users.length,
    },
    data: { shops, products, movements, sales, orders, customers, payments, users },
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
