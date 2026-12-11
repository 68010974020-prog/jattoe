// Writes dist/api/config.php with a salted PBKDF2 hash of the admin password.
// The password itself comes from the ADMIN_PASSWORD environment variable (a GitHub secret)
// and is never written anywhere.
import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const pw = process.env.ADMIN_PASSWORD
const out = process.argv[2] || 'dist/api/config.php'
if (!pw) {
  console.log('ADMIN_PASSWORD not set: admin dashboard stays locked')
  process.exit(0)
}
const salt = randomBytes(16).toString('hex')
const iter = 120000
const hash = pbkdf2Sync(pw, salt, iter, 32, 'sha256').toString('hex')
writeFileSync(out, `<?php\nreturn ['salt' => '${salt}', 'iter' => ${iter}, 'hash' => '${hash}'];\n`)
console.log('admin config written')
