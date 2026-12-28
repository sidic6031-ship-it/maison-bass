import { cookies } from 'next/headers'
import { AddProductPageClient } from '@/components/stocks/add-product-page-client'

export const dynamic = 'force-dynamic'

export default async function AddProductPage() {
  const role = (await cookies()).get('session_role')?.value
  const isAdmin = role === 'admin'

  return <AddProductPageClient isAdmin={isAdmin} />
}
