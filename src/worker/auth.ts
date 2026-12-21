import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import type { Env } from './db'

const jwksCache = new Map<string, JWTVerifyGetKey>()

/** Clés publiques de l'équipe Cloudflare Access (mises en cache par jose). */
export const remoteJwks = (env: Env): JWTVerifyGetKey => {
  let jwks = jwksCache.get(env.ACCESS_TEAM_DOMAIN)
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`))
    jwksCache.set(env.ACCESS_TEAM_DOMAIN, jwks)
  }
  return jwks
}

/** Renvoie l'e-mail du JWT Access s'il est valide (signature, audience, émetteur, expiration), sinon null. */
export async function verifyAccessJwt(token: string | undefined, env: Env, jwks: JWTVerifyGetKey): Promise<string | null> {
  if (!token || !env.ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN) return null
  try {
    const { payload } = await jwtVerify(token, jwks, {
      audience: env.ACCESS_AUD,
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
      algorithms: ['RS256'],
    })
    return typeof payload.email === 'string' && payload.email.includes('@') ? payload.email.toLowerCase() : null
  } catch {
    return null
  }
}

/**
 * E-mail de l'utilisateur de la requête.
 * Le contournement local n'existe qu'en dev : `import.meta.env.DEV` vaut `false` au build,
 * et le bloc est supprimé du bundle de production (vérifié par `npm run check:bundle`).
 */
export async function requestEmail(req: Request, env: Env, jwks: (env: Env) => JWTVerifyGetKey): Promise<string | null> {
  if (import.meta.env.DEV) {
    if (env.DEV_USER_EMAIL) return env.DEV_USER_EMAIL.toLowerCase()
  }
  return verifyAccessJwt(req.headers.get('Cf-Access-Jwt-Assertion') ?? undefined, env, jwks(env))
}
