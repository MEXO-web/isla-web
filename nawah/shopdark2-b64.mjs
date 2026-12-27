/* shopdark2-b64.mjs - dark unlit quad for shop windows, served from memory.
 *
 * Registers scenes/packed/models/shopdark.glb. Square quad, 1.0 m x 1.0 m,
 * CENTRED on its own origin in the XY plane, facing +z. Material:
 * KHR_materials_unlit, alphaMode OPAQUE, baseColorFactor 0.02 linear (near black),
 * no texture, no blending, doubleSided true so it reads from inside the reveal too.
 * Place 0.1 m behind the glass; at scale 4.48 it covers a 2.66 x 2.99 m opening.
 * Serves 1080 bytes.
 */
const PATH = 'scenes/packed/models/shopdark.glb';
const B64 = `
Z2xURgIAAAA4BAAAwAMAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBzaG9wZGFyayJ9LCJzY2VuZSI6MCwic2NlbmVzIjpbeyJub2RlcyI6WzBdfV0sIm5vZGVzIjpbeyJtZXNoIjowLCJuYW1lIjoic2hvcGRhcmsifV0sIm1lc2hlcyI6W3sicHJpbWl0aXZlcyI6W3siYXR0cmlidXRlcyI6eyJQT1NJVElPTiI6MCwiVEVYQ09PUkRfMCI6MX0sImluZGljZXMiOjIsIm1hdGVyaWFsIjowfV19XSwibWF0ZXJpYWxzIjpbeyJuYW1lIjoic2hvcGRhcmsiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JGYWN0b3IiOlswLjAyLDAuMDE5LDAuMDE4LDEuMF0sIm1ldGFsbGljRmFjdG9yIjowLjAsInJvdWdobmVzc0ZhY3RvciI6MS4wfSwiYWxwaGFNb2RlIjoiT1BBUVVFIiwiZG91YmxlU2lkZWQiOnRydWUsImV4dGVuc2lvbnMiOnsiS0hSX21hdGVyaWFsc191bmxpdCI6e319fV0sImV4dGVuc2lvbnNVc2VkIjpbIktIUl9tYXRlcmlhbHNfdW5saXQiXSwiYnVmZmVyVmlld3MiOlt7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MCwiYnl0ZUxlbmd0aCI6NDgsInRhcmdldCI6MzQ5NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0Ijo0OCwiYnl0ZUxlbmd0aCI6MzIsInRhcmdldCI6MzQ5NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0Ijo4MCwiYnl0ZUxlbmd0aCI6MTIsInRhcmdldCI6MzQ5NjN9XSwiYWNjZXNzb3JzIjpbeyJidWZmZXJWaWV3IjowLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NCwidHlwZSI6IlZFQzMiLCJtaW4iOlstMC41LC0wLjUsMF0sIm1heCI6WzAuNSwwLjUsMF19LHsiYnVmZmVyVmlldyI6MSwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjQsInR5cGUiOiJWRUMyIn0seyJidWZmZXJWaWV3IjoyLCJjb21wb25lbnRUeXBlIjo1MTIzLCJjb3VudCI6NiwidHlwZSI6IlNDQUxBUiJ9XSwiYnVmZmVycyI6W3siYnl0ZUxlbmd0aCI6OTJ9XX0gICBcAAAAQklOAAAAAL8AAAC/AAAAAAAAAD8AAAC/AAAAAAAAAD8AAAA/AAAAAAAAAL8AAAA/AAAAAAAAAAAAAIA/AACAPwAAgD8AAIA/AAAAAAAAAAAAAAAAAAABAAIAAAACAAMA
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
