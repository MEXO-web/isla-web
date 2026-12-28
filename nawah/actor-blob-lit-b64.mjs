/* actor-blob-lit-b64.mjs - scenes/packed/models/actor-blob-lit.glb
 *
 * WHY THIS FILE EXISTS: actor-blob.glb with KHR_materials_unlit stripped from its
 * material and nothing else changed. This is a workaround for an engine defect,
 * not a design choice. The engine's unlit shader branch writes alpha as a
 * hardcoded 1.0 and returns before the line that writes base.a, so any material
 * that is both unlit and alphaMode BLEND renders fully opaque. This model takes
 * the lit path, where base.a is written correctly, and its alphaMode BLEND then
 * blends as intended. The real fix is one token in the engine's unlit branch and
 * needs a rebuild; when that lands, this file should be replaced by the original
 * with the extension put back.
 *
 * GENERATED. Every name and number in this header is read out of the file it
 * wraps, because a header that is typed by hand is a header that lies: nineteen
 * of the first twenty-three modules named a different file than the one they
 * served, and a night went into chasing a version that did not exist.
 *
 * Why this file exists: the repository has no binary upload path, so the GLB
 * travels as base64 text and is served to the engine from memory. Import it
 * once, before any scene loads, and the engine's request for
 *   scenes/packed/models/actor-blob-lit.glb
 * is answered from the string below instead of the network.
 *
 *   import './actor-blob-lit-b64.mjs';        // in console-hook.js
 *
 * Source actor-blob-lit.glb, 2688 bytes, sha256 58bfa44d0d647c5aa503bc0745d294abbb6fae34dea0940816f00851c8a6662b.
 * 1 primitive(s), 1 material(s), 1 image(s) , 2 triangles.
 */
const PATH = 'scenes/packed/models/actor-blob-lit.glb';
const B64 = `
Z2xURgIAAACACgAAaAQAAEpTT057ImFzc2V0Ijp7InZlcnNpb24iOiIyLjAiLCJnZW5lcmF0b3IiOiJuYXdhaCBhY3RvciBibG9iIn0sInNjZW5lIjowLCJzY2VuZXMiOlt7Im5vZGVzIjpbMF19XSwibm9kZXMiOlt7Im1lc2giOjAsIm5hbWUiOiJhY3Rvci1ibG9iIn1dLCJtZXNoZXMiOlt7InByaW1pdGl2ZXMiOlt7ImF0dHJpYnV0ZXMiOnsiUE9TSVRJT04iOjAsIlRFWENPT1JEXzAiOjF9LCJpbmRpY2VzIjoyLCJtYXRlcmlhbCI6MH1dfV0sIm1hdGVyaWFscyI6W3sibmFtZSI6ImJsb2IiLCJwYnJNZXRhbGxpY1JvdWdobmVzcyI6eyJiYXNlQ29sb3JUZXh0dXJlIjp7ImluZGV4IjowfSwibWV0YWxsaWNGYWN0b3IiOjAuMCwicm91Z2huZXNzRmFjdG9yIjoxLjAsImJhc2VDb2xvckZhY3RvciI6WzAsMCwwLDEuMF19LCJhbHBoYU1vZGUiOiJCTEVORCIsImRvdWJsZVNpZGVkIjpmYWxzZX1dLCJ0ZXh0dXJlcyI6W3sic291cmNlIjowLCJzYW1wbGVyIjowfV0sInNhbXBsZXJzIjpbeyJtYWdGaWx0ZXIiOjk3MjksIm1pbkZpbHRlciI6OTk4Nywid3JhcFMiOjMzMDcxLCJ3cmFwVCI6MzMwNzF9XSwiaW1hZ2VzIjpbeyJidWZmZXJWaWV3IjozLCJtaW1lVHlwZSI6ImltYWdlL3BuZyIsIm5hbWUiOiJibG9iIn1dLCJidWZmZXJWaWV3cyI6W3siYnVmZmVyIjowLCJieXRlT2Zmc2V0IjowLCJieXRlTGVuZ3RoIjo0OCwidGFyZ2V0IjozNDk2Mn0seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjQ4LCJieXRlTGVuZ3RoIjozMiwidGFyZ2V0IjozNDk2Mn0seyJi
dWZmZXIiOjAsImJ5dGVPZmZzZXQiOjgwLCJieXRlTGVuZ3RoIjoxMiwidGFyZ2V0IjozNDk2M30seyJidWZmZXIiOjAsImJ5dGVPZmZzZXQiOjkyLCJieXRlTGVuZ3RoIjoxNDM3fV0sImFjY2Vzc29ycyI6W3siYnVmZmVyVmlldyI6MCwiY29tcG9uZW50VHlwZSI6NTEyNiwiY291bnQiOjQsInR5cGUiOiJWRUMzIiwibWluIjpbLTEuMiwwLC0xLjJdLCJtYXgiOlsxLjIsMCwxLjJdfSx7ImJ1ZmZlclZpZXciOjEsImNvbXBvbmVudFR5cGUiOjUxMjYsImNvdW50Ijo0LCJ0eXBlIjoiVkVDMiJ9LHsiYnVmZmVyVmlldyI6MiwiY29tcG9uZW50VHlwZSI6NTEyMywiY291bnQiOjYsInR5cGUiOiJTQ0FMQVIifV0sImJ1ZmZlcnMiOlt7ImJ5dGVMZW5ndGgiOjE1Mjl9XX0gICD8BQAAQklOAJqZmb8AAAAAmpmZv5qZmT8AAAAAmpmZv5qZmT8AAAAAmpmZP5qZmb8AAAAAmpmZPwAAAAAAAAAAAACAPwAAAAAAAIA/AACAPwAAAAAAAIA/AAACAAEAAAADAAIAiVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAFZElEQVR42u1b0XKjMAy0sdv8/+dewfhemhvddlcShLS96THjgaYJeNcr2ZJMKT/8qF/4HPxsku/Mf5mAGpzVMYPztybAgrStkL89AiYAZ59dcvQnAV8A8ELIsGc22rOUsgP4HcDP76AABGnPiyDEI4AB3uEayfkSBeAIR40pQckfgbNWiUI+TQE40k2c7TVTgrJ9S8AwoIc4M/N4igJw1C1g1pCMIwQw0Pe2vJ+r+V85o4Z+0tbt6HYDmF0jCfd7MB+A0rfgN0PAZu63mXvdf5d2kP0keAuyw3UHIlARWQIGtP4OdjPAraKG6W+ahH4SfCftRXyO5mB9AZrA
nQCU/R04krk5JpUioR9weAj+xZzZNaoDHWIFBUzi+DYgYCulrMKnsGN/lAB0eB2Aeo0pATvOFLCD3WfAe9Nq9UjoyZG3BFiQr+KslKBGbiYIWEH+3ujjbCCV0BOj34jd38FiUySgGVhHiHJl8mfgGQEqbqhHCUDH14X8LfgbEBGpwDMBHP1GCCgOcNsWj4SesPsGKlDgb0QNqIJGHGEhDnA4o39kEbVHkaRSwCLm/BdCwk0Q8EpU0JImwKa+JZjyvLaYe7sKqEIBzAReE0pQBGQUwAhYAse5k/gBA6i/VNCT3r8lfID1A7fADLIErMJnMMmzmKGZ2GFhs0FPRHmeCjxneAsIWISMbecX57veknmAeobBNJUCaiLgOUrC60UEVGe2sIrpJmboMPqLMYM/M0JPRHzKF0QrQuUH7FoATcCuAZiZ7GLUNyf+cJfNSgFoAp45ZIi4f8dzaDvYrAK/J4A30n/E95cCqpgClwB8hgz7WYOpkCkAzYM5O68PzVHAYqbCWkqZngJYGHwkH9BFhOjNAp7NDwDfHMk3ETDVrA+ogRKUOtjKkV17CkDg3ThFlWTx+udGjkwBnhrYDJHJCbLGCFCzwtmco1egCWMBBbomrhcnW+xNg3b0m1gPHOmDIuGDAmoQFXozhbr2iiLMB9iorTpFFu+5qr8K2+wJ0CUoaxUlryNSJOAjQDUoxNYErg8y/HFHd9JJ6jMWV0/xW5WkiH4/RZEj8/sMhg8EzKBWV4LiJbveRYV3QoyOAU5UHPWe6xFG9yH0IKHIYu6ZuMYpbMAqzNo8rgNU/e9MHzw1fTCBmZBipm43CBA27VWHAHYP738R6KnMox/Ire3w4D3oHNbwlMdnCRGsA46ABK9/u1dG7wmHtYsytU1bqSyuWte3hALW97aJhs8foq+uY+3EHr2RH04nNpHGqmJ5uwSx/mrutzqEsD55SpBOcIoa3QhIiAoX9t42sIkSIgx8hgzW5z1SQAkyrRngmeztOJASswS8nSRC+YHQB7AaXQ/A
Z/J37SQBaynl1zsRb4IQZhYjcoRdlKcWIfvmgK8OKEZANi1uVXCUhBHtI1ILISX/ZpxcC5INLI11pjBiCWAkvAkShlCAGwtMkoay21GibIvy6I+UxpAABv4tUEFqHYCdqYKExSlYqFnk0eIoI+GXUcMK06ZSQDoaLKYzFXZkZba6qdT12fL4mjCFlYBnCkjtD8DZYEskK4pYOF21QQKnxMgHbN70l9khgpna6ji7TOHiii0yjAR7ZvY/z+4RmsZuqjGHSC1e1eaKTVKZ1WHo/bO7xCYQUZLRIytgXLlNbhXXGxAQbpvN7BPMELAHpaurNkoiESpKDEf+KAGFkDAd+Q+yuenRrbLjYEg8ryJAkZCJHZ65WXok1vzlKgJYJ6dwXg3ygM/YLq/SYk/dLm87ySo6uwh5v/ULE4+8M/TVr8zs5QtfmVHbav65l6auem/ws1+bu+z9wR//4uT/V2c/qQj7bV+e/vHHb5bMVEfb00v8AAAAAElFTkSuQmCCAAAA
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
