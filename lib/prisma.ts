import { PrismaClient } from '@prisma/client'

const prismaClientSingleton = () => {
  const datasourceUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL
  return new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined)
}

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>
}

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma
