import { z } from 'zod'

// By default Zod compiles fast-path parsers with `new Function`, which a strict
// Content-Security-Policy (no 'unsafe-eval') and Trusted Types both refuse. Parsing
// without generated code is plenty fast for our payload sizes. Zod reads this flag when
// each schema is created, so this module must be imported before any schema is built.
z.config({ jitless: true })
