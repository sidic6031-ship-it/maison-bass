/**
 * Exécute une requête Prisma en attrapant les erreurs de connexion
 * afin d'éviter un crash serveur 500 lorsque MySQL est temporairement arrêté.
 */
export async function safeDbQuery<T>(
  queryFn: () => Promise<T>,
  fallback: T
): Promise<{ data: T; dbOffline: boolean }> {
  try {
    const data = await queryFn()
    return { data, dbOffline: false }
  } catch (error) {
    console.error('Base de données inaccessible :', error)
    return { data: fallback, dbOffline: true }
  }
}
