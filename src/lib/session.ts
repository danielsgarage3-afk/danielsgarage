import { getSessionUser, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Verifies the signed session cookie AND checks against PostgreSQL that the
 * user is still active and their token_version matches (invalidating old
 * sessions after a password or credential change).
 */
export async function getVerifiedSessionUser(): Promise<SessionUser | null> {
  const session = await getSessionUser();
  if (!session) return null;

  const dbUser = await prisma.usuario.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nombre: true,
      email: true,
      rol: true,
      estado: true,
      token_version: true,
    },
  });

  if (!dbUser || dbUser.estado === 0) {
    return null;
  }

  const sessionVersion = session.tokenVersion ?? 1;
  if (dbUser.token_version !== sessionVersion) {
    return null;
  }

  return {
    id: dbUser.id,
    nombre: dbUser.nombre,
    email: dbUser.email,
    rol: (dbUser.rol as SessionUser["rol"]) || "tecnico",
    tokenVersion: dbUser.token_version,
  };
}
