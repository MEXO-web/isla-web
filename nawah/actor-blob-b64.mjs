/* actor-blob-b64.mjs - contact blob shadow for actors, served from memory.
 *
 * Registers scenes/packed/models/actor-blob.glb so the engine's request is
 * answered from the string below instead of the network.
 *
 * One quad, 1.0 x 1.0 m, flat at y=0, 2 triangles. Material: KHR_materials_unlit,
 * alphaMode BLEND, baseColorTexture a 64x64 RGBA PNG (black, alpha 0.55 at the
 * centre falling to 0 at the rim). No normal map, no metallicRoughness texture.
 * Serves 2496 bytes.
 */
const PATH = 'scenes/packed/models/actor-blob.glb';
const PATH_CAR = 'scenes/packed/models/actor-blob-car.glb';
const B64_CAR = `
Z2xURgIAAADNCgAAuAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBhY3RvciBibG9iIn0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJhY3Rvci1ibG9iIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIlRFWENPT1JEXzAiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6ImJsb2IiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JUZXh0dXJlIjp7ImluZGV4IjowfSwibWV0YWxsaWNGYWN0b3IiOjAuMCwicm91Z2huZXNzRmFjdG9yIjoxLjAsImJhc2VDb2xvckZhY3RvciI6WzAsMCwwLDEuMF19LCJhbHBoYU1vZGUiOiJCTEVORCIsImRvdWJsZVNpZGVkIjpmYWxzZSwiZXh0ZW5zaW9ucyI6eyJLSFJfbWF0ZXJpYWxzX3VubGl0Ijp7fX19XSwiZXh0ZW5zaW9uc1VzZWQiOlsiS0hSX21hdGVyaWFsc191bmxpdCJdLCJ0ZXh0dXJlcyI6W3sic291cmNlIjowLCJzYW1wbGVyIjowfV0sInNhbXBsZXJzIjpbeyJtYWdGaWx0ZXIiOjk3MjksIm1pbkZpbHRlciI6OTk4Nywid3JhcFMiOjMzMDcxLCJ3cmFwVCI6MzMwNzF9XSwiaW1hZ2VzIjpbeyJidWZmZXJWaWV3IjozLCJtaW1lVHlwZSI6ImltYWdlL3BuZyIsIm5hbWUiOiJibG9iIn1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjo0OCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQ4LCJieXRlTGVuZ3RoIjozMiwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjgwLCJieXRlTGVuZ3RoIjoxMiwidGFyZ2V0Ijoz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
`;
const B64 = `Z2xURgIAAADNCgAAuAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBhY3RvciBibG9iIn0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJhY3Rvci1ibG9iIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIlRFWENPT1JEXzAiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6ImJsb2IiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JUZXh0dXJlIjp7ImluZGV4IjowfSwibWV0YWxsaWNGYWN0b3IiOjAuMCwicm91Z2huZXNzRmFjdG9yIjoxLjAsImJhc2VDb2xvckZhY3RvciI6WzAsMCwwLDEuMF19LCJhbHBoYU1vZGUiOiJCTEVORCIsImRvdWJsZVNpZGVkIjpmYWxzZSwiZXh0ZW5zaW9ucyI6eyJLSFJfbWF0ZXJpYWxzX3VubGl0Ijp7fX19XSwiZXh0ZW5zaW9uc1VzZWQiOlsiS0hSX21hdGVyaWFsc191bmxpdCJdLCJ0ZXh0dXJlcyI6W3sic291cmNlIjowLCJzYW1wbGVyIjowfV0sInNhbXBsZXJzIjpbeyJtYWdGaWx0ZXIiOjk3MjksIm1pbkZpbHRlciI6OTk4Nywid3JhcFMiOjMzMDcxLCJ3cmFwVCI6MzMwNzF9XSwiaW1hZ2VzIjpbeyJidWZmZXJWaWV3IjozLCJtaW1lVHlwZSI6ImltYWdlL3BuZyIsIm5hbWUiOiJibG9iIn1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjo0OCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQ4LCJieXRlTGVuZ3RoIjozMiwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjgwLCJieXRlTGVuZ3RoIjoxMiwidGFyZ2V0Ijoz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`;

let cache = null;
let cacheCar = null;

function bytes() {
  if (cache) return cache;
  const clean = B64.replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  cache = out;
  return out;
}

function bytesCar() {
  if (cacheCar) return cacheCar;
  const clean = B64_CAR.replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  cacheCar = out;
  return out;
}

function which(url) {
  if (typeof url !== 'string') return null;
  if (url.indexOf(PATH_CAR) !== -1) return 'car';
  if (url.indexOf(PATH) !== -1) return 'player';
  return null;
}

function matches(url) {
  return which(url) !== null;
}

function slice(bytesArr, headers) {
  // honour a Range header, in case the loader asks for a chunked read
  let range = null;
  if (headers) {
    if (typeof headers.get === 'function') range = headers.get('range');
    else for (const k in headers) if (String(k).toLowerCase() === 'range') range = headers[k];
  }
  if (!range) return { data: bytesArr, start: 0, end: bytesArr.length - 1, partial: false };
  const m = /bytes=(\d*)-(\d*)/.exec(String(range));
  if (!m) return { data: bytesArr, start: 0, end: bytesArr.length - 1, partial: false };
  const start = m[1] ? parseInt(m[1], 10) : 0;
  const end = m[2] ? parseInt(m[2], 10) : bytesArr.length - 1;
  return { data: bytesArr.subarray(start, end + 1), start, end, partial: true };
}

let installed = false;
export function register() {
  if (installed || typeof window === 'undefined') return false;
  installed = true;

  // 1. fetch, which is what the engine's readAsync() uses
  const origFetch = window.fetch && window.fetch.bind(window);
  if (origFetch) {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (matches(url)) {
        const all = which(self.__nawahUrl) === 'car' ? bytesCar() : bytes();
        const r = slice(all, init && init.headers);
        const headers = {
          'content-type': 'model/gltf-binary',
          'content-length': String(r.data.length),
          'accept-ranges': 'bytes'
        };
        if (r.partial) headers['content-range'] = 'bytes ' + r.start + '-' + r.end + '/' + all.length;
        return Promise.resolve(new Response(r.data, { status: r.partial ? 206 : 200, headers }));
      }
      return origFetch(input, init);
    };
  }

  // 2. XHR, which is what emscripten_fetch uses
  if (typeof XMLHttpRequest !== 'undefined') {
    const P = XMLHttpRequest.prototype;
    const origOpen = P.open, origSend = P.send, origSet = P.setRequestHeader;
    P.open = function (method, url) {
      this.__nawahUrl = url;
      this.__nawahRange = null;
      return origOpen.apply(this, arguments);
    };
    P.setRequestHeader = function (name, value) {
      if (String(name).toLowerCase() === 'range') this.__nawahRange = value;
      return origSet.apply(this, arguments);
    };
    P.send = function (body) {
      if (!matches(this.__nawahUrl)) return origSend.apply(this, arguments);
      const self = this;
      const all = which(self.__nawahUrl) === 'car' ? bytesCar() : bytes();
      const r = slice(all, { get: () => self.__nawahRange });
      const text = new TextDecoder().decode(r.data);
      const def = (k, v) => { try { Object.defineProperty(self, k, { value: v, configurable: true }); } catch (e) {} };
      setTimeout(function () {
        const rt = self.responseType;
        def('readyState', 4);
        def('status', r.partial ? 206 : 200);
        def('statusText', 'OK');
        def('responseURL', self.__nawahUrl);
        def('response', rt === 'arraybuffer' ? r.data.buffer
                       : rt === 'blob' ? new Blob([r.data], { type: 'model/gltf-binary' })
                       : rt === 'json' ? null : text);
        def('responseText', rt === 'arraybuffer' || rt === 'blob' ? '' : text);
        def('getResponseHeader', (n) => String(n).toLowerCase() === 'content-type'
              ? 'model/gltf-binary'
              : String(n).toLowerCase() === 'content-length' ? String(r.data.length) : null);
        def('getAllResponseHeaders', () => 'content-type: model/gltf-binary\r\ncontent-length: ' + r.data.length);
        const fire = (type) => {
          try {
            let ev;
            if (type === 'progress' && typeof ProgressEvent === 'function') {
              ev = new ProgressEvent(type, { loaded: r.data.length, total: r.data.length, lengthComputable: true });
            } else {
              ev = new Event(type);
              try { ev.loaded = r.data.length; ev.total = r.data.length; ev.lengthComputable = true; } catch (e) {}
            }
            self.dispatchEvent(ev);
          } catch (e) {}
        };
        fire('readystatechange');
        fire('progress');
        fire('load');
        fire('loadend');
      }, 0);
    };
  }
  return true;
}

register();
