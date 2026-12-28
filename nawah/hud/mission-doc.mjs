/* mission-doc.mjs - what a mission document must contain, and what to say when it does not.
 *
 * NO SILENT FALLBACK. If the document is missing or wrong, the game must say so
 * out loud: a card that reads "the mission data could not be loaded" is worth
 * more than a mission that quietly runs on constants nobody can see. That is the
 * whole reason this module exists - the temptation, when a document is absent, is
 * to fall back to the values that used to be hard-coded, and a game that works
 * from invisible data is the failure mode this project keeps finding.
 *
 * validateMission() returns {ok, errors}. A caller that gets ok:false shows the
 * errors and disables the mission; it never substitutes values.
 */

const REQUIRED_STRINGS = [
  'id', 'title', 'objective', 'objective_active', 'objective_complete',
  'accept_text', 'complete_text', 'prompt_accept', 'prompt_deliver',
  'distance_prefix', 'distance_suffix', 'save_key'
];

const REQUIRED_STATES = ['idle', 'active', 'complete'];

function num(v) { return typeof v === 'number' && isFinite(v); }

export function validateMission(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return { ok: false, errors: ['the mission document is not an object'] };
  }

  for (const k of REQUIRED_STRINGS) {
    if (typeof doc[k] !== 'string' || !doc[k].length) {
      errors.push('missing or empty text field: ' + k);
    }
  }

  for (const side of ['giver', 'target']) {
    const p = doc[side];
    if (!p || typeof p !== 'object') { errors.push('missing point: ' + side); continue; }
    for (const axis of ['x', 'z']) {
      if (!num(p[axis])) errors.push(side + '.' + axis + ' is not a finite number (' + JSON.stringify(p[axis]) + ')');
    }
    if (!num(p.radius) || p.radius <= 0) errors.push(side + '.radius must be a positive number');
  }

  if (num(doc.giver && doc.giver.x) && num(doc.giver && doc.giver.z) &&
      num(doc.target && doc.target.x) && num(doc.target && doc.target.z)) {
    const dx = doc.target.x - doc.giver.x, dz = doc.target.z - doc.giver.z;
    if (Math.sqrt(dx * dx + dz * dz) < 1) {
      errors.push('giver and target are less than 1 m apart, so the mission cannot be walked');
    }
  }

  if (!Array.isArray(doc.states)) errors.push('states is not a list');
  else for (const s of REQUIRED_STATES) {
    if (doc.states.indexOf(s) < 0) errors.push('states is missing "' + s + '"');
  }

  if (doc.spawn && (!num(doc.spawn.x) || !num(doc.spawn.z))) {
    errors.push('spawn.x/spawn.z are not finite numbers');
  }

  return { ok: errors.length === 0, errors };
}

/* The two lines a broken mission shows. The reason is the validator's own words,
   so the card names the field that is wrong instead of saying "error". */
export const MISSION_ERROR_TITLE = 'المهمة';
export const MISSION_ERROR_OBJECTIVE = 'تعذر تحميل بيانات المهمة';
