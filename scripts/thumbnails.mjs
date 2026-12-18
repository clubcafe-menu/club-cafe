// Exécuter après avoir ajouté ou remplacé une image locale. Nécessite ImageMagick 7.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
mkdirSync('images/thumbs', {recursive:true});
const index = {};
for (const name of readdirSync('images').filter(n => n.endsWith('.webp')).sort()) {
  const src = 'images/' + name;
  const hash = createHash('sha256').update('360-q79-v1').update(readFileSync(src)).digest('hex').slice(0,16);
  const target = 'images/thumbs/' + hash + '.webp';
  if (!existsSync(target)) execFileSync('magick', [src, '-thumbnail','360x360>', '-strip', '-quality','79',target]);
  index[src] = target;
}
// Précharger les miniatures de départ dès l’installation, avant la prise de contrôle de la page.
const snapshot = readFileSync('js/snapshot.js', 'utf8');
const menu = JSON.parse(snapshot.split('window.CC_SNAPSHOT = ')[1].trim().replace(/;$/, ''));
const picks = [...menu.menuItems,...menu.items,...menu.offers].filter(p => p.featured);
const initial = [...menu.menuItems, ...picks, ...(menu.shop || [])].map(p => index[p.img]).filter(Boolean);
const manifest = '// Généré par scripts/thumbnails.mjs\n' +
  'globalThis.CC_THUMBS = ' + JSON.stringify(index).replace(/</g,'\\u003c') + ';\n' +
  'globalThis.CC_HOME_PREVIEWS = ' + JSON.stringify([...new Set(initial)].slice(0,40)) + ';\n';
writeFileSync('js/thumbnails.js', manifest);
console.log(Object.keys(index).length + ' miniatures référencées');
