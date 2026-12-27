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
const B64 = `
Z2xURgIAAADACQAAmAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBhY3RvciBibG9iIn0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJhY3Rvci1ibG9iIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIlRFWENPT1JEXzAiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6ImJsb2IiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JUZXh0dXJlIjp7ImluZGV4IjowfSwibWV0YWxsaWNGYWN0b3IiOjAuMCwicm91Z2huZXNzRmFjdG9yIjoxLjB9LCJhbHBoYU1vZGUiOiJCTEVORCIsImRvdWJsZVNpZGVkIjpmYWxzZSwiZXh0ZW5zaW9ucyI6eyJLSFJfbWF0ZXJpYWxzX3VubGl0Ijp7fX19XSwiZXh0ZW5zaW9uc1VzZWQiOlsiS0hSX21hdGVyaWFsc191bmxpdCJdLCJ0ZXh0dXJlcyI6W3sic291cmNlIjowLCJzYW1wbGVyIjowfV0sInNhbXBsZXJzIjpbeyJtYWdGaWx0ZXIiOjk3MjksIm1pbkZpbHRlciI6OTk4Nywid3JhcFMiOjMzMDcxLCJ3cmFwVCI6MzMwNzF9XSwiaW1hZ2VzIjpbeyJidWZmZXJWaWV3IjozLCJtaW1lVHlwZSI6ImltYWdlL3BuZyIsIm5hbWUiOiJibG9iIn1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjo0OCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQ4LCJieXRlTGVuZ3RoIjozMiwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjgwLCJieXRlTGVuZ3RoIjoxMiwidGFyZ2V0IjozNDk2M30seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQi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
`;

let cache = null;

function bytes() {
  if (cache) return cache;
  const clean = B64.replace(/\s+/g, '');
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  cache = out;
  return out;
}

function matches(url) {
  return typeof url === 'string' && url.indexOf(PATH) !== -1;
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
        const all = bytes();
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
      const all = bytes();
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
