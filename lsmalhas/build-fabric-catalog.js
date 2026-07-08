const fs = require('fs');
const path = require('path');

const SOURCES = [
  {
    slug: 'digital-collection-s25',
    label: 'Digital Collection S25',
    collection: 'S25',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-s25/',
    file: 'lsmalhas-pages/digital-collection-s25.html'
  },
  {
    slug: 'digital-collection-w25',
    label: 'Digital Collection W25',
    collection: 'W25',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-w25/',
    file: 'lsmalhas-pages/digital-collection-w25.html'
  },
  {
    slug: 'digital-collection-s24',
    label: 'Digital Collection S24',
    collection: 'S24',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-s24/',
    file: 'lsmalhas-pages/digital-collection-s24.html'
  },
  {
    slug: 'digital-collection-w24',
    label: 'Digital Collection W24',
    collection: 'W24',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-w24/',
    file: 'lsmalhas-pages/digital-collection-w24.html'
  },
  {
    slug: 'digital-collection-s23',
    label: 'Digital Collection S23',
    collection: 'S23',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-s23/',
    file: 'lsmalhas-pages/digital-collection-s23.html'
  },
  {
    slug: 'digital-collection-s22',
    label: 'Digital Collection S22',
    collection: 'S22',
    type: 'digital_collection',
    url: 'https://lsmalhas.com/digital-collection-s22/',
    file: 'lsmalhas-pages/digital-collection-s22.html'
  },
  {
    slug: 'jerseys',
    label: 'Jerseys archive',
    collection: null,
    type: 'category_archive',
    url: 'https://lsmalhas.com/jerseys/',
    file: 'lsmalhas-pages/jerseys.html'
  }
];

const materialMap = {
  CO: { key: 'cotton', label: 'Cotton' },
  PES: { key: 'polyester', label: 'Polyester' },
  RPET: { key: 'polyester', label: 'Polyester', qualifiers: ['recycled'] },
  PA: { key: 'polyamide', label: 'Polyamide' },
  EA: { key: 'elastane', label: 'Elastane' },
  CLY: { key: 'lyocell', label: 'Lyocell' },
  CMD: { key: 'modal', label: 'Modal' },
  MCCMD: { key: 'micromodal', label: 'Micromodal' },
  CV: { key: 'viscose', label: 'Viscose' },
  LI: { key: 'linen', label: 'Linen' },
  WO: { key: 'wool', label: 'Wool' },
  WV: { key: 'virgin_wool', label: 'Virgin wool' },
  WS: { key: 'cashmere', label: 'Cashmere' },
  SE: { key: 'silk', label: 'Silk' },
  CU: { key: 'cupro', label: 'Cupro' },
  CA: { key: 'acetate', label: 'Acetate' },
  AC: { key: 'acetate', label: 'Acetate' },
  FM: { key: 'metallic_fiber', label: 'Metallic fiber' },
  PM: { key: 'metallic_yarn', label: 'Metallic yarn' },
  PAN: { key: 'acrylic', label: 'Acrylic' },
  PP: { key: 'polypropylene', label: 'Polypropylene' },
  KP: { key: 'kapok', label: 'Kapok' },
  MCCLY: { key: 'micro_lyocell', label: 'Micro lyocell' },
  SK: { key: 'silk', label: 'Silk' },
  RE: { key: 'other_regenerated_fiber', label: 'Other regenerated fiber' }
};

const namedMaterials = [
  ['repreve', { key: 'polyester', label: 'Polyester', qualifiers: ['recycled', 'repreve'] }],
  ['acetate naia', { key: 'acetate', label: 'Acetate', qualifiers: ['naia'] }],
  ['microtencel', { key: 'micro_lyocell', label: 'Micro lyocell', qualifiers: ['tencel'] }],
  ['micro tencel', { key: 'micro_lyocell', label: 'Micro lyocell', qualifiers: ['tencel'] }],
  ['roica', { key: 'elastane', label: 'Elastane', qualifiers: ['roica'] }],
  ['cupro', { key: 'cupro', label: 'Cupro' }],
  ['crabyon', { key: 'crabyon', label: 'Crabyon' }],
  ['banana', { key: 'banana_fiber', label: 'Banana fiber' }],
  ['pineapple', { key: 'pineapple_fiber', label: 'Pineapple fiber' }],
  ['soy', { key: 'soy_fiber', label: 'Soy fiber' }],
  ['micromodal', { key: 'micromodal', label: 'Micromodal' }],
  ['microlyocell', { key: 'micro_lyocell', label: 'Micro lyocell' }],
  ['circulose', { key: 'circulose', label: 'Circulose' }],
  ['refibra', { key: 'refibra', label: 'Refibra' }],
  ['seacell', { key: 'seacell', label: 'SeaCell' }],
  ['bamboo', { key: 'bamboo_viscose', label: 'Bamboo viscose' }],
  ['nettle', { key: 'nettle', label: 'Nettle' }],
  ['hemp', { key: 'hemp', label: 'Hemp' }],
  ['kapok', { key: 'kapok', label: 'Kapok' }],
  ['alpaca', { key: 'alpaca', label: 'Alpaca' }],
  ['yak', { key: 'yak', label: 'Yak' }]
];

function cleanHtml(value) {
  return (value || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;| /g, ' ')
    .replace(/&#x2122;/g, 'TM')
    .replace(/&amp;/g, '&')
    .replace(/&eacute;/g, 'e')
    .replace(/\s+/g, ' ')
    .trim();
}

function plainText(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function extractPage(source) {
  const html = fs.readFileSync(source.file, 'utf8');
  const blocks = [...html.matchAll(/<div class="et_pb_column et_pb_column_1_3[\s\S]*?(?=<\/div> <!-- \.et_pb_column -->)/g)]
    .map((match) => match[0]);

  return blocks.flatMap((block, index) => {
    const imageUrl = block.match(/<a href="(https:\/\/lsmalhas\.com\/wp-content\/uploads\/[^"]+\.(?:jpg|jpeg|png))" class="et_pb_lightbox_image"/i)?.[1];
    const name = cleanHtml(block.match(/<h6 class="et_pb_module_header">([\s\S]*?)<\/h6>/)?.[1]);
    const description = block.match(/<div class="et_pb_blurb_description">([\s\S]*?)<\/div>/)?.[1];
    if (!imageUrl || !name || !description) return [];

    const lines = [...description.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((line) => cleanHtml(line[1]));
    const reference = lines.find((line) => /^LS/i.test(line)) || null;
    const compositionOriginal = (lines.find((line) => /^Composition:/i.test(line)) || '').replace(/^Composition:\s*/i, '');
    const weightOriginal = (lines.find((line) => /^Weight:/i.test(line)) || '').replace(/^Weight:\s*/i, '');
    const widthOriginal = (lines.find((line) => /^Width:/i.test(line)) || '').replace(/^Width:\s*/i, '');
    const gsm = Number((weightOriginal.match(/[0-9]+(?:[,.][0-9]+)?/)?.[0] || '').replace(',', '.'));
    const widthMeters = Number((widthOriginal.match(/[0-9]+(?:[,.][0-9]+)?/)?.[0] || '').replace(',', '.'));
    if (!compositionOriginal || !Number.isFinite(gsm)) return [];

    return [{
      sourceRecordId: `${source.slug}-${index + 1}`,
      name,
      reference,
      compositionOriginal,
      gsm,
      weightOriginal,
      widthMeters,
      widthOriginal,
      imageUrl,
      source: {
        slug: source.slug,
        label: source.label,
        collection: source.collection,
        type: source.type,
        url: source.url
      }
    }];
  });
}

function normalizeQualifier(value) {
  const text = plainText(value);
  const qualifiers = [];
  if (/organic|\borg\b|biologic/.test(text)) qualifiers.push('organic');
  if (/regenerative/.test(text)) qualifiers.push('regenerative');
  if (/recycled|recot|rpet/.test(text)) qualifiers.push('recycled');
  if (/supima/.test(text)) qualifiers.push('supima');
  if (/pima/.test(text)) qualifiers.push('pima');
  if (/aegean/.test(text)) qualifiers.push('aegean');
  if (/micro/.test(text)) qualifiers.push('micro');
  if (/virgin/.test(text)) qualifiers.push('virgin');
  if (/merino/.test(text)) qualifiers.push('merino');
  if (/ecovero/.test(text)) qualifiers.push('ecovero');
  if (/coolmax/.test(text)) qualifiers.push('coolmax');
  if (/supplex/.test(text)) qualifiers.push('supplex');
  if (/cordura/.test(text)) qualifiers.push('cordura');
  if (/seacell/.test(text)) qualifiers.push('seacell');
  if (/rainbow/.test(text)) qualifiers.push('rainbow');
  return [...new Set(qualifiers)];
}

function normalizeMaterial(segment) {
  const original = segment.trim();
  const compact = original.replace(/\s+/g, ' ');
  const codeMatch = compact.match(/^(?:Micro\s+)?([A-Z]{2,6})(?:\b|\s|$)/);
  let material = null;

  if (codeMatch && materialMap[codeMatch[1]]) {
    material = { ...materialMap[codeMatch[1]] };
  } else {
    const lower = plainText(compact);
    const named = namedMaterials.find(([needle]) => lower.includes(needle));
    material = named ? { ...named[1] } : { key: 'unknown', label: 'Unknown' };
  }

  const qualifiers = [...(material.qualifiers || []), ...normalizeQualifier(compact)];
  return {
    key: material.key,
    label: material.label,
    percent: null,
    qualifiers: [...new Set(qualifiers)],
    raw: original
  };
}

function parseComposition(composition) {
  const parts = [];
  const regex = /(\d+(?:[,.]\d+)?)\s*%\s*([^0-9]+?)(?=\s+\d+(?:[,.]\d+)?\s*%|$)/g;
  let match;
  while ((match = regex.exec(composition)) !== null) {
    const material = normalizeMaterial(match[2]);
    material.percent = Number(match[1].replace(',', '.'));
    parts.push(material);
  }
  return parts;
}

function appearanceTags(fabric) {
  const text = plainText(`${fabric.name} ${fabric.compositionOriginal}`);
  const tags = [];
  const add = (key, label, group) => tags.push({ key, label, group });

  if (/stripe/.test(text)) add('stripes', 'Stripes', 'pattern');
  if (/jacquard/.test(text)) add('jacquard', 'Jacquard', 'pattern');
  if (/fantasy/.test(text)) add('fantasy', 'Fantasy', 'pattern');
  if (/devore/.test(text)) add('devore', 'Devore', 'pattern');
  if (/lurex|metalized|metallic/.test(text)) add('metallic', 'Metallic/Lurex', 'pattern');
  if (/rainbow/.test(text)) add('rainbow', 'Rainbow', 'pattern');
  if (/melange/.test(text)) add('melange', 'Melange', 'color_effect');
  if (/jaspe/.test(text)) add('jaspe', 'Jaspe', 'color_effect');
  if (/flame|flam[eé]/.test(text)) add('flame', 'Flame', 'texture');
  if (/rustic/.test(text)) add('rustic', 'Rustic', 'texture');
  if (/crepe/.test(text)) add('crepe', 'Crepe', 'texture');
  if (/borboto/.test(text)) add('borboto', 'Borboto', 'texture');
  if (/favo/.test(text)) add('favo', 'Favo', 'texture');
  if (/carbon|brushed|carded/.test(text)) add('brushed_or_carded', 'Brushed/Carded finish', 'finish');
  if (/membrane|impermeable|breathable/.test(text)) add('membrane', 'Membrane', 'finish');
  if (/vintage/.test(text)) add('vintage', 'Vintage finish', 'finish');
  if (/botanic/.test(text)) add('botanic', 'Botanic', 'finish');
  if (/skin care/.test(text)) add('skin_care', 'Skin care', 'finish');

  const seen = new Set();
  return tags.filter((tag) => {
    if (seen.has(tag.key)) return false;
    seen.add(tag.key);
    return true;
  });
}

function constructionFromName(name) {
  const text = plainText(name);
  if (/jersey/.test(text)) return 'jersey';
  if (/rib/.test(text)) return 'rib';
  if (/interlock/.test(text)) return 'interlock';
  if (/fleece/.test(text)) return 'fleece';
  if (/ponto roma/.test(text)) return 'ponto_roma';
  if (/double face/.test(text)) return 'double_face';
  if (/piquet/.test(text)) return 'piquet';
  if (/ottoman/.test(text)) return 'ottoman';
  if (/velvet|peluche/.test(text)) return 'velvet';
  return 'other';
}

function cottonPercent(materials) {
  return materials
    .filter((material) => material.key === 'cotton')
    .reduce((sum, material) => sum + material.percent, 0);
}

function mergeSources(records) {
  const byKey = new Map();
  for (const record of records) {
    const key = [
      record.reference || record.sourceRecordId,
      record.name,
      record.compositionOriginal,
      record.gsm,
      record.widthOriginal
    ].join('|');
    if (!byKey.has(key)) {
      byKey.set(key, { ...record, sourcePages: [record.source] });
      delete byKey.get(key).source;
    } else {
      const existing = byKey.get(key);
      existing.sourcePages.push(record.source);
      if (existing.imageUrl === record.imageUrl) continue;
      existing.relatedImageUrls = [...new Set([...(existing.relatedImageUrls || []), record.imageUrl])];
    }
  }
  return [...byKey.values()];
}

function normalizeFabric(fabric, index) {
  const materials = parseComposition(fabric.compositionOriginal);
  const tags = appearanceTags(fabric);
  const materialKeys = [...new Set(materials.map((material) => material.key))];
  const patternTags = tags.filter((tag) => tag.group === 'pattern').map((tag) => tag.key);
  const colorEffectTags = tags.filter((tag) => tag.group === 'color_effect').map((tag) => tag.key);
  const construction = constructionFromName(fabric.name);
  const sourceCollections = [...new Set(fabric.sourcePages.map((source) => source.collection).filter(Boolean))];
  const sourceLabels = fabric.sourcePages.map((source) => source.label);
  return {
    ...fabric,
    id: `${fabric.reference || 'no-ref'}-${index + 1}`,
    sourceCollections,
    sourceLabels,
    construction,
    isJerseyRelevant: construction === 'jersey' || fabric.sourcePages.some((source) => source.slug === 'jerseys'),
    materials,
    materialKeys,
    cottonPercent: cottonPercent(materials),
    is100PercentCotton: materials.length > 0 && materials.every((material) => material.key === 'cotton') && cottonPercent(materials) === 100,
    hasCotton: cottonPercent(materials) > 0,
    appearanceTags: tags.map((tag) => tag.key),
    appearanceLabels: tags.map((tag) => tag.label),
    patternTags,
    colorEffectTags,
    textureTags: tags.filter((tag) => tag.group === 'texture').map((tag) => tag.key),
    finishTags: tags.filter((tag) => tag.group === 'finish').map((tag) => tag.key),
    isPlainCandidate: patternTags.length === 0 && colorEffectTags.length === 0,
    hasStrongPattern: patternTags.length > 0
  };
}

const rawRecords = SOURCES.flatMap(extractPage);
const fabrics = mergeSources(rawRecords).map(normalizeFabric);
const materialOptions = [...new Map(fabrics.flatMap((fabric) => fabric.materials.map((material) => [material.key, material.label])))]
  .map(([key, label]) => ({ key, label }))
  .sort((a, b) => a.label.localeCompare(b.label));
const appearanceOptions = [...new Map(fabrics.flatMap((fabric) => fabric.appearanceTags.map((key, index) => [key, fabric.appearanceLabels[index]])))]
  .map(([key, label]) => ({ key, label }))
  .sort((a, b) => a.label.localeCompare(b.label));
const collectionOptions = SOURCES.filter((source) => source.collection).map((source) => ({
  key: source.collection,
  label: source.label
}));

const original = {
  sourcePages: SOURCES,
  records: rawRecords
};
const normalized = {
  schemaVersion: 2,
  generatedAt: new Date().toISOString(),
  sourcePages: SOURCES,
  assumptions: [
    'Dataset includes only Digital Collection S25, W25, S24, W24, S23, S22, and the Jerseys archive.',
    'CO is Cotton; PES/RPET Polyester; PA Polyamide; EA Elastane; LI Linen; WO/WV Wool; CV Viscose; CLY Lyocell; CMD Modal; MCCMD/Micromodal Micromodal.',
    'Each fabric keeps sourcePages/sourceCollections so supplier requests can cite the collection where it appeared.',
    'Jersey relevance is true for fabrics named Jersey or fabrics from the Jerseys archive.',
    'Plain candidate excludes strong pattern and color-effect tags such as stripes, jacquard, fantasy, devore, metallic/lurex, rainbow, melange, and jaspe.'
  ],
  materialOptions,
  appearanceOptions,
  collectionOptions,
  constructionOptions: [...new Set(fabrics.map((fabric) => fabric.construction))].sort(),
  fabrics
};

fs.writeFileSync('fabric-catalog.original.json', `${JSON.stringify(original, null, 2)}\n`);
fs.writeFileSync('fabric-catalog.normalized.json', `${JSON.stringify(normalized, null, 2)}\n`);
fs.writeFileSync('fabric-catalog.normalized.js', `window.JERSEY_DATA = ${JSON.stringify(normalized, null, 2)};\n`);

const unknown = fabrics.flatMap((fabric) => fabric.materials.filter((material) => material.key === 'unknown').map((material) => ({
  reference: fabric.reference,
  name: fabric.name,
  composition: fabric.compositionOriginal,
  raw: material.raw
})));

console.log(JSON.stringify({
  sourceRecords: rawRecords.length,
  dedupedFabrics: fabrics.length,
  jerseyRelevant: fabrics.filter((fabric) => fabric.isJerseyRelevant).length,
  containsCotton: fabrics.filter((fabric) => fabric.hasCotton).length,
  gsm200to270JerseyCotton: fabrics.filter((fabric) => fabric.isJerseyRelevant && fabric.gsm >= 200 && fabric.gsm <= 270 && fabric.hasCotton).length,
  unknownMaterials: unknown
}, null, 2));
