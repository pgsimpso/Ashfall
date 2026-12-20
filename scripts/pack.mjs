// Also produce an offline, double-clickable build. The normal dist/index.html
// keeps cacheable files for hosting and doesn't need a service worker.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'

const mime = {
  '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff',
}
const read = path => readFileSync(path, 'utf8')
const files = readdirSync('dist/assets')
for (const file of files) {
  const ext = extname(file)
  if (!mime[ext] && ext !== '.css' && ext !== '.js') {
    throw new Error('Unknown portable asset type for ' + file)
  }
}
function single(extension) {
  const matching = files.filter(name => extname(name) === extension)
  if (matching.length !== 1) throw new Error('Expected one ' + extension + ' bundle')
  return read('dist/assets/' + matching[0])
}

function embed(bundle) {
  for (const file of files) {
    const type = mime[extname(file)]
    if (!type) continue
    const data = readFileSync('dist/assets/' + file).toString('base64')
    const url = 'data:' + type + ';base64,' + data
    bundle = bundle.replaceAll('./assets/' + file, url).replaceAll('./' + file, url).replaceAll(file, url)
  }
  if (files.some(file => mime[extname(file)] && bundle.includes(file))) {
    throw new Error('An external asset remains in the portable build')
  }
  return bundle
}

const css = embed(single('.css'))
const js = embed(single('.js')).replaceAll('</script', '<\\/script')
const motion = `CMU Graphics Lab Motion Capture Database (https://mocap.cs.cmu.edu/)

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
CMU permits inclusion in products and prohibits direct resale of motion data, including conversions.
BVH source https://github.com/Shriinivas/cmubvh
`
const licenses = ['three', '@fontsource/cinzel']
  .map(pkg => pkg + '\n\n' + read('node_modules/' + pkg + '/LICENSE')).concat(motion).join('\n')
writeFileSync('dist/THIRD-PARTY-NOTICES.txt', licenses)
const standalone = read('dist/index.html')
  .replace(/<script [^>]*src="[^"]+\.js"><\/script>/, () => '<script type="module">' + js + '</script>')
  .replace(/<link [^>]*href="[^"]+\.css">/, () => '<style>' + css + '</style>')
  .replace('</html>', () => '<!--\n' + licenses + '\n-->\n</html>')
if (!standalone.includes('<style>') || !standalone.includes('<script type="module">')) {
  throw new Error('Missing embedded styles or scripts')
}
writeFileSync('dist/Ashfall.html', standalone)
console.log('Portable build written to dist/Ashfall.html')
