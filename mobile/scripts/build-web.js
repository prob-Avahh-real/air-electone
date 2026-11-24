const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = __dirname.replace(/\/scripts$/, '');
const www = path.join(root, 'www');
const src = path.join(root, 'src');

fs.mkdirSync(www, { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(src, 'app.js')],
  bundle: true,
  format: 'esm',
  outfile: path.join(www, 'js', 'app.js'),
  sourcemap: true,
  target: ['es2020'],
});

fs.copyFileSync(path.join(root, 'index.html'), path.join(www, 'index.html'));

const androidPublic = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'public');
if (fs.existsSync(path.join(root, 'android'))) {
  fs.mkdirSync(path.join(androidPublic, 'js'), { recursive: true });
  fs.copyFileSync(path.join(www, 'index.html'), path.join(androidPublic, 'index.html'));
  fs.copyFileSync(path.join(www, 'js', 'app.js'), path.join(androidPublic, 'js', 'app.js'));
  const map = path.join(www, 'js', 'app.js.map');
  if (fs.existsSync(map)) {
    fs.copyFileSync(map, path.join(androidPublic, 'js', 'app.js.map'));
  }
}

console.log('Built air-electone → www/');
