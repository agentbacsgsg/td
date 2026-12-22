import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'

const read = (file) => readFile(file, 'utf8')
const { version } = JSON.parse(await read(new URL('../package.json', import.meta.url)))
const assets = await readdir('dist/assets')
const asset = (name) => 'dist/assets/' + name
const js = await read(asset(assets.find((n) => n.endsWith('.js'))))
let css = await read(asset(assets.find((n) => n.endsWith('.css'))))
for (const name of assets.filter((n) => /\.woff2?$/.test(n))) {
  const data = await readFile(asset(name), 'base64')
  css = css.replaceAll('/assets/' + name, 'data:font/' + name.split('.').pop() + ';base64,' + data)
}
let html = (await read('dist/index.html'))
  .replace(
    /<script [^>]+src="[^"]+"><\/script>/,
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
if (html.includes('="/assets/') || css.includes('/assets/')) throw Error('Unbundled offline asset')
for (const name of ['phaser/LICENSE.md', '@fontsource/jersey-10/LICENSE']) {
  html += '\n<!--\n' + (await read('node_modules/' + name)) + '\n-->'
}
await mkdir('private', { recursive: true })
const output = `private/Briarwatch-v${version}.html`
await writeFile(output, html)
console.log(output)
