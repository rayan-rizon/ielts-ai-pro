/**
 * IELTS accepts UK and US spellings alike. Every word is rewritten to its US
 * spelling so the two sides of a comparison meet; only words that really have
 * two spellings are touched, so a misspelling never becomes right
 * ("exercize" is not a US spelling of "exercise").
 */
const OUR =
  /^((?:un|dis|mis|re)?(?:behavi|col|fav|flav|harb|hon|hum|lab|neighb|od|rum|sav|vap|vig|arm|parl|endeav|splend|clam|ranc|val))our/;
const YSE = /^((?:psycho)?anal|paral|catal|electrol|hydrol)ys(e|es|ed|ing|er|ers)$/;
const RE =
  /^((?:amphi)?theat|cent|fib|calib|lust|somb|spect|sab|och|meag|(?:kilo|centi|milli|nano|micro)?(?:met|lit))re(s|d)?$/;
const DOUBLE_L =
  /^(travel|cancel|label|model|signal|tunnel|fuel|channel|level|marvel|counsel|jewel|panel|total|dial|equal|quarrel|shovel|duel|initial|pedal|rival|spiral)l(ed|ing|ings|er|ers|or|ors|ous|ously)$/;
const ISE = /^(.{3,})is(e|es|ed|ing|er|ers|ation|ations|able)$/;
// Words that end in -ise in every country, by what comes before the "ise".
const ALWAYS_ISE =
  /([aouw]|pr|^sunr|^moonr|^exerc|^conc|^(?:im)?prec|^exc|^inc|^circumc|^advert|^rev|^superv|^telev|^improv|^dev|^adv|^(?:com)?prom|^prem|^parad|^treat|^dem|^desp|^chast|^expert|^franch|^merchand|^pract|^mort|^chem)$/;

const PAIRS = new Map(
  Object.entries({
    ageing: 'aging',
    aluminium: 'aluminum',
    anaemia: 'anemia',
    anaemic: 'anemic',
    analogue: 'analog',
    archaeology: 'archeology',
    archaeologist: 'archeologist',
    archaeologists: 'archeologists',
    archaeological: 'archeological',
    artefact: 'artifact',
    artefacts: 'artifacts',
    catalogue: 'catalog',
    catalogues: 'catalogs',
    cheque: 'check',
    cheques: 'checks',
    cosy: 'cozy',
    defence: 'defense',
    defences: 'defenses',
    draught: 'draft',
    draughts: 'drafts',
    encyclopaedia: 'encyclopedia',
    enrol: 'enroll',
    enrolment: 'enrollment',
    fulfil: 'fulfill',
    fulfilment: 'fulfillment',
    grey: 'gray',
    greys: 'grays',
    haemoglobin: 'hemoglobin',
    instalment: 'installment',
    instalments: 'installments',
    jewellery: 'jewelry',
    judgement: 'judgment',
    judgements: 'judgments',
    kerb: 'curb',
    kerbs: 'curbs',
    licence: 'license',
    licences: 'licenses',
    manoeuvre: 'maneuver',
    manoeuvres: 'maneuvers',
    maths: 'math',
    mould: 'mold',
    moulds: 'molds',
    moustache: 'mustache',
    oestrogen: 'estrogen',
    offence: 'offense',
    offences: 'offenses',
    omelette: 'omelet',
    paediatric: 'pediatric',
    plough: 'plow',
    ploughs: 'plows',
    ploughing: 'plowing',
    programme: 'program',
    programmes: 'programs',
    pyjamas: 'pajamas',
    sceptic: 'skeptic',
    sceptical: 'skeptical',
    scepticism: 'skepticism',
    skilful: 'skillful',
    storey: 'story',
    storeys: 'stories',
    sulphur: 'sulfur',
    tyre: 'tire',
    tyres: 'tires',
    woollen: 'woolen',
    yoghurt: 'yogurt',
  })
);

const iseToIze = (word) => {
  const match = word.match(ISE);
  if (!match || ALWAYS_ISE.test(match[1])) return word;
  return `${match[1]}iz${match[2]}`;
};

const usWord = (word) =>
  PAIRS.get(word) ??
  iseToIze(
    word
      .replace(OUR, '$1or')
      .replace(YSE, '$1yz$2')
      .replace(RE, (_, stem, end = '') => `${stem}er${end === 'd' ? 'ed' : end}`)
      .replace(DOUBLE_L, '$1$2')
  );

/** Lowercase text with each word in its US spelling. */
export const toUsSpelling = (text) => text.replace(/[a-z]{4,}/g, usWord);
