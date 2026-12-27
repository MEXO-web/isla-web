/* Document repair for the service worker.
 *
 * index.html on the branch carries two defects that only matter at parse time:
 *   1. a stray "play.js></script>" at the very start of the file, before the doctype;
 *   2. <script src=play.js> with no closing tag, so the <script type=module
 *      src=audio.mjs> that follows is swallowed as text inside play.js.
 * Repairing the response here keeps the live page correct without editing the file.
 */
export async function repair(response) {
  const type = response.headers.get('content-type') || '';
  if (type.indexOf('text/html') < 0) return response;
  let text = await response.text();
  const before = text.length;
  text = text.replace(/^play\.js><\/script>/, '');
  text = text.replace('<script src=play.js><script', '<script src=play.js></script><script');
  return new Response(text, {
    status: response.status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-nawah-repair': String(before - text.length),
    },
  });
}

export default { repair };
