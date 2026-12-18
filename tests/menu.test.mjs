import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = f => readFileSync(f, 'utf8');
const env = {window:{}};
for (const name of ['sheet-core','snapshot','thumbnails']) runInNewContext(read('js/'+name+'.js'), env);
const {readProducts,readCategories,prepareMenu} = env.CCSheetCore;
const d = env.window.CC_SNAPSHOT;
const all = [...d.items,...d.menuItems,...d.offers];
test('La carte peut être chargée plusieurs fois sans altérer ses libellés', () => {
  const serialized = JSON.stringify(d);
  assert.equal(JSON.stringify(prepareMenu(d)),serialized);
  assert.equal(new Set(all.map(p=>p.id)).size,all.length);
  assert.ok(all.length);
  for (const p of all) {
    assert.ok(d.cats.some(c=>c.id === p.cat));
    assert.ok(p.name && p.price);
    for (const id of p.pair || []) assert.ok(all.some(q=>q.id===id));
  }
});
test('Images et miniatures locales accessibles', () => {
  for (const p of all.concat(d.shop || [])) {
    for (const file of [p.img,p.second].filter(Boolean)) {
      if (!file.startsWith('images/')) continue;
      assert.ok(existsSync(file),file);
      const thumb = env.CC_THUMBS[file];
      if (thumb) assert.ok(existsSync(thumb),thumb);
    }
  }
});
test('Format français et identifiants de catégories, y compris les futures synchronisations', () => {
  const products=readProducts('id,cat,name,price,desc,detail,sub,img\n101,matin,Formule Le Club,"7,50€",Du 8h30 Au 11:30,Viennoiserie Classiqe,,\n168,chaus,Thés,3.50,,,, "https://loremflickr.com/640/640/tea,cup?lock=313"\n250,gourmands,Test,2,,,Boissons Frappé,\n');
  assert.equal(products.items[0].name,'Formule Le Club – Petit-déjeuner');
  assert.equal(products.items[0].price,'7,50€');
  assert.equal(products.items[0].detail,'viennoiserie classique');
  assert.equal(products.items[0].desc,'De 8 h 30 à 11 h 30');
  assert.equal(products.items[1].img,'images/The-infusion.webp');
  assert.equal(products.items[2].sub,'Boissons frappées');
  assert.equal(readCategories('id,name\nchaus,Boissons Chauds')[0].name,'Boissons chaudes');
  assert.throws(()=>readProducts('id,name\n1,Test'));
});
test('Tous les scripts et styles du site sont dans le cache initial', () => {
  const assets=JSON.parse(read('sw.js').match(/const ASSETS = (\[[^;]+\]);/)[1]);
  for(const path of assets) assert.ok(existsSync(path),path);
  for (const [,file] of read('index.html').matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
    assert.ok(assets.includes('./'+file),file);
  }
  assert.equal(assets.length,new Set(assets).size);
});
