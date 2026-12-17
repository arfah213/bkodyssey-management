// Zod, set up for the CSP: it must not compile parsers with `new Function`.
// Import `z` from here, so the setting is in place before any schema is built.
import { z } from 'zod'

z.config({ jitless: true })

export { z }
