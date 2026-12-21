import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import { displayName, type Me } from '../../shared/types'
import { body, optText, type AppEnv } from '../http'
import { users } from '../schema'

export const me = new Hono<AppEnv>()
  .get('/', (c) => {
    const u = c.get('user')
    return c.json<Me>({ ...u, displayName: displayName(u) })
  })
  .patch('/', async (c) => {
    const firstName = optText((await body(c.req)).firstName, 'Prénom', 40)
    const u = c.get('user')
    await c.get('db').update(users).set({ firstName }).where(eq(users.id, u.id))
    return c.json<Me>({ ...u, firstName, displayName: displayName({ ...u, firstName }) })
  })
