/* street-plate-b64.mjs - scenes/packed/models/street-plate.glb
 *
 * GENERATED. Every name and number in this header is read out of the file it
 * wraps, because a header that is typed by hand is a header that lies: nineteen
 * of the first twenty-three modules named a different file than the one they
 * served, and a night went into chasing a version that did not exist.
 *
 * Why this file exists: the repository has no binary upload path, so the GLB
 * travels as base64 text and is served to the engine from memory. Import it
 * once, before any scene loads, and the engine's request for
 *   scenes/packed/models/street-plate.glb
 * is answered from the string below instead of the network.
 *
 *   import './street-plate-b64.mjs';        // in console-hook.js
 *
 * Source street-plate-one.glb, 1376 bytes, sha256 b6d36a4f92816d869f62b63f22d53ab32d9fa5fc42951a05d985a2512a7831ff.
 * 1 primitive(s), 1 material(s), 1 image(s) , 2 triangles.
 */
const PATH = 'scenes/packed/models/street-plate.glb';
const B64 = `
Z2xURgIAAABgBQAAuAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBzdHJlZXQga2l0In0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJzdHJlZXQtcGxhdGUuZ2xiIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIk5PUk1BTCI6MSwiVEVYQ09PUkRfMCI6Mn0sImluZGljZXMiOjMsIm1hdGVyaWFsIjowfV19XSwiYWNjZXNzb3JzIjpbeyJidWZmZXJWaWV3IjowLCJjb21wb25lbnRUeXBlIjo1MTI2LCJjb3VudCI6NCwidHlwZSI6IlZFQzMiLCJtaW4iOlstMC41NzUsMC4wLDAuMF0sIm1heCI6WzAuNTc1LDAuMywwLjBdfSx7ImJ1ZmZlclZpZXciOjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo0LCJ0eXBlIjoiVkVDMyJ9LHsiYnVmZmVyVmlldyI6MiwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjQsInR5cGUiOiJWRUMyIn0seyJidWZmZXJWaWV3IjozLCJjb21wb25lbnRUeXBlIjo1MTIzLCJjb3VudCI6NiwidHlwZSI6IlNDQUxBUiJ9XSwiYnVmZmVyVmlld3MiOlt7ImJ1ZmZlciI6MCwiYnl0ZU9mZnNldCI6MCwiYnl0ZUxlbmd0aCI6NDgsInRhcmdldCI6MzQ5NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0Ijo0OCwiYnl0ZUxlbmd0aCI6NDgsInRhcmdldCI6MzQ5NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0Ijo5NiwiYnl0ZUxlbmd0aCI6MzIsInRhcmdldCI6MzQ5
NjJ9LHsiYnVmZmVyIjowLCJieXRlT2Zmc2V0IjoxMjgsImJ5dGVMZW5ndGgiOjEyLCJ0YXJnZXQiOjM0OTYzfV0sImJ1ZmZlcnMiOlt7ImJ5dGVMZW5ndGgiOjE0MH1dLCJtYXRlcmlhbHMiOlt7Im5hbWUiOiJzdHJlZXQtcGxhdGUiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJtZXRhbGxpY0ZhY3RvciI6MC4wLCJyb3VnaG5lc3NGYWN0b3IiOjAuNiwiYmFzZUNvbG9yRmFjdG9yIjpbMS4wLDEuMCwxLjAsMS4wXSwiYmFzZUNvbG9yVGV4dHVyZSI6eyJpbmRleCI6MH19LCJhbHBoYU1vZGUiOiJCTEVORCJ9XSwiaW1hZ2VzIjpbeyJ1cmkiOiIuLi90ZXh0dXJlcy90ZXhfc3RyZWV0LXBsYXRlLnBuZyJ9XSwidGV4dHVyZXMiOlt7InNhbXBsZXIiOjAsInNvdXJjZSI6MH1dLCJzYW1wbGVycyI6W3sibWFnRmlsdGVyIjo5NzI5LCJtaW5GaWx0ZXIiOjk5ODcsIndyYXBTIjoxMDQ5Nywid3JhcFQiOjEwNDk3fV19IIwAAABCSU4AMzMTvwAAAAAAAAAAMzMTPwAAAAAAAAAAMzMTP5qZmT4AAAAAMzMTv5qZmT4AAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAIA/AAAAAAAAAAAAAIA/AAAAAAAAgD8AAIA/AACAPwAAgD8AAAAAAAAAAAAAAAAAAAEAAgAAAAIAAwA=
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
