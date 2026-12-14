/* =====================================================================
   catalog.js — the list of mocks and practice sets shown on the site.
   To add a practice set for every topic: write data/practice-<id>-<n>-data.js for each topic
   and raise SETS_PER_TOPIC. To add a topic: write its set files and add a line to TOPICS.
   To add a mock: write data/mockN-data.js and add a line to MOCKS.
   ===================================================================== */
/* The four content modules of the official CSCA Mathematics syllabus. */
const DOMAINS = {
  si: 'Sets & Inequalities',
  fn: 'Functions',
  ga: 'Geometry & Algebra',
  ps: 'Probability & Statistics'
};
const DOMAIN_ORDER = ['si', 'fn', 'ga', 'ps'];

const MOCKS = [
  { id: 'mock1', n: 1, title: 'Mock Test 1', file: 'data/mock1-data.js' },
  { id: 'mock2', n: 2, title: 'Mock Test 2', file: 'data/mock2-data.js' },
  { id: 'mock3', n: 3, title: 'Mock Test 3', file: 'data/mock3-data.js' },
  { id: 'mock4', n: 4, title: 'Mock Test 4', file: 'data/mock4-data.js' },
  { id: 'mock5', n: 5, title: 'Mock Test 5', file: 'data/mock5-data.js' },
  { id: 'mock6', n: 6, title: 'Mock Test 6', file: 'data/mock6-data.js' },
  { id: 'mock7', n: 7, title: 'Mock Test 7', file: 'data/mock7-data.js' },
  { id: 'mock8', n: 8, title: 'Mock Test 8', file: 'data/mock8-data.js' },
  { id: 'mock9', n: 9, title: 'Mock Test 9', file: 'data/mock9-data.js' },
  { id: 'mock10', n: 10, title: 'Mock Test 10', file: 'data/mock10-data.js' },
  { id: 'mock11', n: 11, title: 'Mock Test 11', file: 'data/mock11-data.js' },
  { id: 'mock12', n: 12, title: 'Mock Test 12', file: 'data/mock12-data.js' },
  { id: 'mock13', n: 13, title: 'Mock Test 13', file: 'data/mock13-data.js' },
  { id: 'mock14', n: 14, title: 'Mock Test 14', file: 'data/mock14-data.js' },
  { id: 'mock15', n: 15, title: 'Mock Test 15', file: 'data/mock15-data.js' }
];

const SETS_PER_TOPIC = 3;

const TOPICS = [
  { id: 'sets',        title: 'Sets & Inequalities',     d: 'si', blurb: 'Sets, set operations, quadratic, rational and absolute-value inequalities' },
  { id: 'functions',   title: 'Functions',               d: 'fn', blurb: 'Domain, range, parity, monotonicity, exponents and logarithms' },
  { id: 'sequences',   title: 'Sequences & Derivatives', d: 'fn', blurb: 'Arithmetic and geometric sequences, sums, derivatives, tangent lines' },
  { id: 'limits',      title: 'Limits',                  d: 'fn', blurb: 'Limits of sequences and functions, continuity, two important limits' },
  { id: 'trig',        title: 'Trigonometry',            d: 'ga', blurb: 'Radians, identities, reduction formulas, graphs, sum and double-angle' },
  { id: 'complex',     title: 'Complex Numbers',         d: 'ga', blurb: 'Arithmetic, conjugate, modulus, geometric meaning' },
  { id: 'vectors',     title: 'Vectors',                 d: 'ga', blurb: 'Plane and space vectors, dot product, parallel and perpendicular' },
  { id: 'lines',       title: 'Lines',                   d: 'ga', blurb: 'Slope, inclination, equations of lines, distance, parallel and perpendicular' },
  { id: 'conics',      title: 'Conic Sections',          d: 'ga', blurb: 'Circles, ellipses, hyperbolas, parabolas' },
  { id: 'planes',      title: 'Planes & Lines in Space', d: 'ga', blurb: 'Equations of planes and lines in space, angles and distances' },
  { id: 'solid',       title: 'Solid Geometry',          d: 'ga', blurb: 'Prisms, pyramids, cylinders, cones, spheres; surface area and volume' },
  { id: 'probability', title: 'Probability',             d: 'ps', blurb: 'Counting, classical probability, independence, conditional probability' },
  { id: 'random',      title: 'Random Variables',        d: 'ps', blurb: 'Distributions, expectation, variance, binomial and normal' },
  { id: 'statistics',  title: 'Statistics',              d: 'ps', blurb: 'Sampling, mean, median, mode, variance, frequency histograms' }
];

/* One entry per set. Set 1 keeps the old id, file and testId (e.g. 'limits', 'hw-limits'),
   so students' earlier results still show up. Sets 2+ are 'limits-2', 'hw-limits-2', etc. */
const PRACTICE = [];
TOPICS.forEach(t => {
  for (let n = 1; n <= SETS_PER_TOPIC; n++) {
    const id = n === 1 ? t.id : t.id + '-' + n;
    PRACTICE.push({
      id: id,
      topic: t.id,
      topicTitle: t.title,
      set: n,
      d: t.d,
      blurb: t.blurb,
      title: t.title + (n === 1 ? '' : ' · Set ' + n),
      file: 'data/practice-' + id + '-data.js',
      testId: 'hw-' + id
    });
  }
});

/* Load a data file (classic script that defines a global) and resolve when done. */
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });
}
