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
const B64 = `Z2xURgIAAADgCQAAuAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBhY3RvciBibG9iIn0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJhY3Rvci1ibG9iIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIlRFWENPT1JEXzAiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6ImJsb2IiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JUZXh0dXJlIjp7ImluZGV4IjowfSwibWV0YWxsaWNGYWN0b3IiOjAuMCwicm91Z2huZXNzRmFjdG9yIjoxLjAsImJhc2VDb2xvckZhY3RvciI6WzAsMCwwLDEuMF19LCJhbHBoYU1vZGUiOiJCTEVORCIsImRvdWJsZVNpZGVkIjpmYWxzZSwiZXh0ZW5zaW9ucyI6eyJLSFJfbWF0ZXJpYWxzX3VubGl0Ijp7fX19XSwiZXh0ZW5zaW9uc1VzZWQiOlsiS0hSX21hdGVyaWFsc191bmxpdCJdLCJ0ZXh0dXJlcyI6W3sic291cmNlIjowLCJzYW1wbGVyIjowfV0sInNhbXBsZXJzIjpbeyJtYWdGaWx0ZXIiOjk3MjksIm1pbkZpbHRlciI6OTk4Nywid3JhcFMiOjMzMDcxLCJ3cmFwVCI6MzMwNzF9XSwiaW1hZ2VzIjpbeyJidWZmZXJWaWV3IjozLCJtaW1lVHlwZSI6ImltYWdlL3BuZyIsIm5hbWUiOiJibG9iIn1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjo0OCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQ4LCJieXRlTGVuZ3RoIjozMiwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjgwLCJieXRlTGVuZ3RoIjoxMiwidGFyZ2V0Ijoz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`;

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
