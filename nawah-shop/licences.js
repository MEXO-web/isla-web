// Licence policy for the Nawah store.
// Sketchfab returns a human label on every model (model.license.label) and nothing else:
// no slug, no URL, no machine-readable permissions. The API also has no licence filter
// parameter (verified: license=cc0 returns CC BY-NC-SA models), so every rule below is
// applied to the label on our side.
//
// Label strings are taken from live API responses sampled across all 18 categories
// (432 downloadable models, 21 Dec 2026). Anything not in this table is treated as
// unknown and kept out of the default results rather than guessed at.

export const LICENCES = {
  'CC0 Public Domain': {
    id: 'cc0',
    badge: 'CC0',
    short: 'CC0',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    attribution: false,
    share_alike: false,
    non_commercial: false,
    no_derivs: false,
    tone: 'open',
    ar: 'ملك عام — بلا شروط',
  },
  'CC Attribution': {
    id: 'by',
    badge: 'CC BY',
    short: 'CC BY',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: true,
    share_alike: false,
    non_commercial: false,
    no_derivs: false,
    tone: 'by',
    ar: 'نسب العمل للمؤلف',
  },
  'CC Attribution-ShareAlike': {
    id: 'by-sa',
    badge: 'CC BY-SA',
    short: 'CC BY-SA',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    attribution: true,
    share_alike: true,
    non_commercial: false,
    no_derivs: false,
    tone: 'sa',
    ar: 'نسب + مشاركة الرخصة نفسها',
  },
  'CC Attribution-NoDerivs': {
    id: 'by-nd',
    badge: 'CC BY-ND',
    short: 'CC BY-ND',
    url: 'https://creativecommons.org/licenses/by-nd/4.0/',
    attribution: true,
    share_alike: false,
    non_commercial: false,
    no_derivs: true,
    tone: 'nd',
    ar: 'نسب + ممنوع التعديل',
  },
  'CC Attribution-NonCommercial': {
    id: 'by-nc',
    badge: 'CC BY-NC',
    short: 'CC BY-NC',
    url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    attribution: true,
    share_alike: false,
    non_commercial: true,
    no_derivs: false,
    tone: 'nc',
    ar: 'نسب + ممنوع الاستخدام التجاري',
  },
  'CC Attribution-NonCommercial-ShareAlike': {
    id: 'by-nc-sa',
    badge: 'CC BY-NC-SA',
    short: 'CC BY-NC-SA',
    url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    attribution: true,
    share_alike: true,
    non_commercial: true,
    no_derivs: false,
    tone: 'nc',
    ar: 'نسب + غير تجاري + مشاركة الرخصة',
  },
  'CC Attribution-NonCommercial-NoDerivs': {
    id: 'by-nc-nd',
    badge: 'CC BY-NC-ND',
    short: 'CC BY-NC-ND',
    url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
    attribution: true,
    share_alike: false,
    non_commercial: true,
    no_derivs: true,
    tone: 'nc',
    ar: 'نسب + غير تجاري + ممنوع التعديل',
  },
  // Sketchfab's own free licence, not Creative Commons. Terms differ from CC and
  // attribution is still expected, so it gets a badge and a link of its own.
  'Free Standard': {
    id: 'skfb-standard',
    badge: 'Free Standard',
    short: 'رخصة Sketchfab',
    url: 'https://sketchfab.com/licenses',
    attribution: true,
    share_alike: false,
    non_commercial: false,
    no_derivs: false,
    tone: 'standard',
    ar: 'رخصة Sketchfab المجانية',
  },
};

const UNKNOWN = {
  id: 'unknown',
  badge: '؟',
  short: 'رخصة غير معروفة',
  url: '',
  attribution: true,
  share_alike: true,
  non_commercial: true,
  no_derivs: true,
  tone: 'unknown',
  ar: 'رخصة غير معروفة — تُعامل كالأشد تقييدًا',
};

// The hosted catalogue writes "CC BY 4.0"; Sketchfab writes "CC Attribution". Both mean
// the same licence, so labels are normalised before lookup instead of being duplicated.
const ALIASES = {
  'cc0': 'CC0 Public Domain',
  'cc0 1.0': 'CC0 Public Domain',
  'public domain': 'CC0 Public Domain',
  'cc by': 'CC Attribution',
  'cc by-sa': 'CC Attribution-ShareAlike',
  'cc by-nd': 'CC Attribution-NoDerivs',
  'cc by-nc': 'CC Attribution-NonCommercial',
  'cc by-nc-sa': 'CC Attribution-NonCommercial-ShareAlike',
  'cc by-nc-nd': 'CC Attribution-NonCommercial-NoDerivs',
  'standard': 'Free Standard',
  'sketchfab standard': 'Free Standard',
};

export function normaliseLicence(label) {
  if (!label) return '';
  let s = label.trim().replace(/\s+/g, ' ');
  s = s.replace(/\s+v?\d+(\.\d+)?$/i, '');          // drop a trailing version: "CC BY 4.0" -> "CC BY"
  const key = s.toLowerCase();
  if (ALIASES[key]) return ALIASES[key];
  const byId = Object.values(LICENCES).find((l) => l.id === key);
  if (byId) return Object.keys(LICENCES).find((k) => LICENCES[k] === byId);
  return s;
}

export function classifyLicence(label) {
  if (!label) return { ...UNKNOWN, label: '' };
  const canonical = normaliseLicence(label);
  const hit = LICENCES[canonical];
  return hit ? { ...hit, label: canonical, raw: label.trim() } : { ...UNKNOWN, label: label.trim() };
}

// Which licences the user asked to hide. Defaults hide nothing that we can show
// honestly, but share-alike and non-commercial are called out because they change
// what the finished project may do.
export function passesFilters(policy, filters = {}) {
  if (!policy || policy.id === 'unknown') return filters.allowUnknown === true;
  if (filters.hideNC && policy.non_commercial) return false;
  if (filters.hideSA && policy.share_alike) return false;
  if (filters.hideND && policy.no_derivs) return false;
  if (filters.onlyCc0 && policy.id !== 'cc0') return false;
  return true;
}
