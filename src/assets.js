export function asset(path) {
  const version = __ASSETS__[path];
  return version ? path + '?v=' + version : path;
}

export async function modelResponse(path) {
  const response = await fetch(asset(path));
  if (!response.ok) throw new Error('Could not load ' + path);
  return response;
}

export async function modelBuffer(path, source) {
  const response = source || await modelResponse(path);
  const buffer = await response.arrayBuffer();
  if (new DataView(buffer).getUint16(0) !== 0x1f8b) return buffer;
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export const yieldPage = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
