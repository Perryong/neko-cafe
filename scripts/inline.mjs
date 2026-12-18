// Turn the offline Vite build into one self-contained HTML file.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const from = 'dist-offline', out = 'dist/neko-cafe.html'
let html = readFileSync(join(from, 'index.html'), 'utf8')
const read = path => readFileSync(join(from, path.replace(/^\.?\//, '')), 'utf8')

html = html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, (_, src) =>
  // A literal "</script" would end the inline element early, and "<!--" can switch the parser into
  // an escaped state; both only occur inside strings, where the backslash is harmless.
  `<script type="module">${read(src).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script>`)
html = html.replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, (_, href) =>
  `<style>${read(href).replaceAll('</style', '<\\/style')}</style>`)

// Check the page shell's attributes and the stylesheet's url()s; script text is code, not markup.
const shell = html.replace(/<script type="module">[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '')
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('')
const local = [...shell.matchAll(/\b(?:src|href)="(?!data:|https?:|#)([^"]+)"/g)].map(m => m[1])
  .concat([...css.matchAll(/url\((?!["']?data:)["']?([^)"']+)/g)].map(m => m[1]))
if (local.length) {
  console.error(`inline: local assets left in ${out}:\n  ${local.join('\n  ')}`)
  process.exit(1)
}
const notices = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8').replaceAll('--', '- -')
mkdirSync('dist', { recursive: true })
writeFileSync(out, `<!--\n${notices}\n-->\n${html}`)
console.log(`inline: wrote ${out} (${(statSync(out).size / 1024 / 1024).toFixed(2)} MB)`)
