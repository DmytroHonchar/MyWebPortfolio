const fs = require('node:fs');
const path = require('node:path');

const site = path.resolve(__dirname, '../public');
const cache = path.join(site, 'cache/http');
const manifest = path.join(cache, 'manifest.json');
const { files, versions } = fs.existsSync(manifest)
  ? JSON.parse(fs.readFileSync(manifest, 'utf8'))
  : { files: {}, versions: {} };

module.exports = function assets(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const url = req.path === '/' ? '/index.html' : req.path;
  const versioned = Object.hasOwn(versions, url) && req.query.v === versions[url];
  if (versioned) {
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (/^\/(images\/optimized|vendor\/aos-2\.3\.4)\//.test(url)) {
    res.set('Cache-Control', 'public, max-age=86400');
  }
  const model = url.endsWith('.bin.gz');
  if (!Object.hasOwn(files, url) || (model && !versioned)) return next();
  const { id, size, mtimeMs } = files[url];
  res.vary('Accept-Encoding');
  if (req.headers.range || !req.headers['accept-encoding']) return next();
  const type = req.acceptsEncodings('br') || req.acceptsEncodings('gzip');
  if (type !== 'br' && type !== 'gzip') return next();
  const source = path.join(url.startsWith('/src/') ? path.dirname(site) : site, url);
  fs.stat(source, (error, stat) => {
    if (error || size !== stat.size || mtimeMs !== stat.mtimeMs) return next();
    const variant = type === 'gzip' && model ? source : path.join(cache, id + (type === 'br' ? '.br' : '.gz'));
    res.type(model ? 'application/octet-stream' : path.extname(url));
    res.set('Content-Encoding', type);
    res.sendFile(variant);
  });
};
