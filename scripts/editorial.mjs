// Build-only editorial inventory; never served by the production package.
import { readFileSync } from 'node:fs';
import { tools, toolById, relatedTools as existingRelatedTools } from '../assets/js/registry.js';

const load = name => JSON.parse(readFileSync(new URL('./editorial/' + name, import.meta.url), 'utf8'));
const isText = x => typeof x === 'string' && x.trim().length > 0;
const requireText = (value, label) => { if (!isText(value)) throw Error('Missing editorial text: ' + label); };
const slugs = new Set(), titles = new Set(), descriptions = new Set();
export const articles = load('articles.json');
if (!Array.isArray(articles)) throw Error('Article inventory must be an array.');
for (const article of articles) {
  const {slug,title,description,intro,sections,relatedTools,sources=[]} = article;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '') || slugs.has(slug)) throw Error('Invalid or duplicate article slug: ' + slug);
  slugs.add(slug);
  for (const [value,label] of [[title,'title'],[description,'description'],[intro,'intro']]) requireText(value,slug+' '+label);
  if (titles.has(title) || descriptions.has(description)) throw Error('Duplicate article title/description: ' + slug);
  titles.add(title); descriptions.add(description);
  if (!Array.isArray(sections) || sections.length < 2) throw Error('Provide multiple substantive sections: ' + slug);
  for (const section of sections) {
    requireText(section.heading,slug+' heading');
    if (!Array.isArray(section.paragraphs) || !section.paragraphs.length || !section.paragraphs.every(isText)) throw Error('Invalid paragraphs: ' + slug);
    if (section.bullets != null && (!Array.isArray(section.bullets) || !section.bullets.every(isText))) throw Error('Invalid bullets: ' + slug);
  }
  if (!Array.isArray(relatedTools) || relatedTools.length < 2 || new Set(relatedTools).size !== relatedTools.length || relatedTools.some(id=>!toolById.has(id))) throw Error('Invalid toolkit links: ' + slug);
  if (!Array.isArray(sources)) throw Error('Invalid references: '+slug);
  for (const source of sources) {
    requireText(source.label,slug+' reference label');
    const url = new URL(source.url);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('Only public HTTPS references: ' + slug);
  }
}

for (const article of articles) {
  if (article.relatedArticles != null && (!Array.isArray(article.relatedArticles) || new Set(article.relatedArticles).size !== article.relatedArticles.length || article.relatedArticles.some(id=>id===article.slug || !slugs.has(id)))) throw Error('Invalid related article links: '+article.slug);
}
export const toolContent = load('tool-content.json');
if (!toolContent || Array.isArray(toolContent) || typeof toolContent !== 'object') throw Error('Tool editorial content must be an object.');
for (const [id,entry] of Object.entries(toolContent)) {
  if (!toolById.has(id) || !entry || typeof entry !== 'object') throw Error('Unknown tool editorial entry: ' + id);
  if (entry.title != null) requireText(entry.title,id+' title');
  if (entry.description != null) requireText(entry.description,id+' description');
  if (entry.modified != null && !/^\d{4}-\d{2}-\d{2}$/.test(entry.modified)) throw Error('Invalid editorial revision date: '+id);
  if (!Array.isArray(entry.sections) || !entry.sections.length) throw Error('Missing tool guide sections: '+id);
  for (const section of entry.sections) {
    requireText(section.h,id+' section title');
    if (!(isText(section.p) || (Array.isArray(section.p) && section.p.length && section.p.every(isText))) && !(Array.isArray(section.list) && section.list.length && section.list.every(isText))) throw Error('Empty tool editorial section: '+id);
  }
}
// One authored search identity per existing real tool. Separate metadata from
// the detailed user-visible description (do not truncate or discard limits).
export const SEARCH_CONTENT_REVISION = '2027-01-02';
export const toolSearchContent = load('tool-search-content.json');
if (!toolSearchContent || Array.isArray(toolSearchContent) || typeof toolSearchContent !== 'object') throw Error('Tool search content must be an object.');
const normalized = value => value.trim().replace(/\s+/g, ' ').toLowerCase();
const toolTitles = new Map(), toolDescriptions = new Map(), addedParagraphs = new Map();
const addUnique = (map, text, label, id) => {
  const key = normalized(text);
  if (map.has(key)) throw Error('Duplicate ' + label + ': '+id+' and '+map.get(key));
  map.set(key,id);
};
for(const id of Object.keys(toolSearchContent)) if(!toolById.has(id)) throw Error('Unknown search intent tool: '+id);
for(const tool of tools){
  const id=tool.id, entry=toolSearchContent[id];
  if(!entry || typeof entry!=='object' || Array.isArray(entry)) throw Error('Missing search content: '+id);
  for(const key of Object.keys(entry)) if(!['seoTitle','metaDescription','sections','relatedTools'].includes(key)) throw Error('Unknown search content field: '+id+' '+key);
  requireText(entry.seoTitle,id+' search title');requireText(entry.metaDescription,id+' search description');
  // Practical editorial bounds, not a claim about Google display character limits.
  if(entry.seoTitle.length>90||/\|\s*iHaveTools|https?:\/\//i.test(entry.seoTitle)) throw Error('Search title too long or redundant: '+id);
  if(entry.metaDescription.length<45||entry.metaDescription.length>240) throw Error('Search description too short/long: '+id);
  addUnique(toolTitles,entry.seoTitle,'tool search title',id);
  addUnique(toolDescriptions,entry.metaDescription,'tool meta description',id);
  if(!Array.isArray(entry.sections) || entry.sections.length>3) throw Error('Invalid search guide section list: '+id);
  const headings=new Set([...tool.guide,...(toolContent[id]?.sections||[])].map(b=>normalized(b.h)));
  for(const section of entry.sections){
    if(!section || Object.keys(section).some(k=>!['heading','paragraphs','bullets'].includes(k))) throw Error('Invalid search guide fields: '+id);
    requireText(section.heading,id+' search guide heading');
    if(headings.has(normalized(section.heading))) throw Error('Repeated guide heading: '+id+' '+section.heading);
    headings.add(normalized(section.heading));
    if(!Array.isArray(section.paragraphs)||!section.paragraphs.length||!section.paragraphs.every(isText)) throw Error('Missing search guide paragraphs: '+id);
    if(section.bullets!=null&&(!Array.isArray(section.bullets)||!section.bullets.every(isText))) throw Error('Invalid search guide bullets: '+id);
    for(const para of [...section.paragraphs,...(section.bullets||[])]) addUnique(addedParagraphs,para,'authored search guide text',id);
  }
  if(entry.relatedTools!=null&&(!Array.isArray(entry.relatedTools)||entry.relatedTools.length<2||entry.relatedTools.length>6||new Set(entry.relatedTools).size!==entry.relatedTools.length||entry.relatedTools.some(other=>other===id||!toolById.has(other)))) throw Error('Invalid search workflow links: '+id);
}
// Contextually useful guide links for four tools that were accessible through
// home/category navigation, but had no inbound links from another tool's
// actual workflow or guide. Keep these below the workspace, not as promoted
// unrelated action buttons.
export const contextualToolLinks = {
  'html-live-preview': [['lorem-ipsum-generator','try sample text to check the layout before replacing it with real copy']],
  'markdown-preview': [['lorem-ipsum-generator','generate labeled placeholder paragraphs to evaluate a draft layout']],
  'scientific-calculator': [['quadratic-equation-solver','solve a quadratic equation when evaluating an expression is not enough']],
  'right-triangle-calculator': [['quadratic-equation-solver','solve a quadratic arising from a more general algebra problem']],
  'gcd-lcm-calculator': [['prime-factorization-calculator','inspect the prime factors behind a GCD or LCM']],
  'fraction-calculator': [['prime-factorization-calculator','inspect common factors when simplifying fractions']],
  'fd-calculator': [['rd-calculator','compare regular monthly deposits with one lump-sum deposit']],
  'savings-goal-calculator': [['rd-calculator','estimate the maturity value of fixed monthly bank deposits']],
};
for(const [source,links] of Object.entries(contextualToolLinks)) {
  if(!toolById.has(source)||links.some(([id,note])=>id===source||!toolById.has(id)||!isText(note))) throw Error('Invalid contextual tool link: '+source);
}

export const articlesForTool = id => articles.filter(a=>a.relatedTools.includes(id));
export const articlesForCategory = id => articles.filter(a=>a.relatedTools.some(tool=>toolById.get(tool).categories.includes(id)));
export const editorialTool = tool => {
  const originalEntry=toolContent[tool.id];
  const base=originalEntry ? {...tool,...(originalEntry.description?{description:originalEntry.description}:{}),...(originalEntry.title?{seoTitle:originalEntry.title}:{}),...(originalEntry.modified?{modified:originalEntry.modified}:{}),guide:[...tool.guide,...originalEntry.sections]} : tool;
  const entry=toolSearchContent[tool.id];
  // Preserve previous guide additions; render new tool-specific task advice in
  // the same static guide below the workspace, with proper heading hierarchy.
  const searchBlocks=entry.sections.map(section=>({h:section.heading,p:section.paragraphs,...(section.bullets?.length?{list:section.bullets}:{})}));
  const contextualLinks=contextualToolLinks[tool.id];
  if(contextualLinks)searchBlocks.push({h:'For a related task',links:contextualLinks.map(([id,note])=>({id,label:toolById.get(id).name,note}))});
  return {...base,seoTitle:entry.seoTitle,searchDescription:entry.metaDescription,
    ...(entry.relatedTools?{related:[...new Set([...entry.relatedTools,...existingRelatedTools(base,6).map(x=>x.id)])].slice(0,6)}:{}),
    ...(searchBlocks.length?{guide:[...base.guide,...searchBlocks],modified:base.modified&&base.modified>SEARCH_CONTENT_REVISION?base.modified:SEARCH_CONTENT_REVISION}:{}),
  };
};

// Small manual task journeys based on actual separately functioning tools.
export const categoryJourneys = {
  pdf: {
    heading:'Prepare a PDF packet',
    intro:'Combine photos and documents into one readable packet before sending or uploading it.',
    steps:[
      ['image-to-pdf','Turn any required photos into PDF pages.'],
      ['pdf-merge','Combine the documents in their intended order.'],
      ['pdf-organizer','Review page order and remove or rotate pages where needed.'],
      ['pdf-compress','If there is a size limit, compare the optimized copy with the original.'],
    ],
    caution:'Keep the original files and check the final page count, visual quality and any required signatures or forms. Each step is separate: download the result and select it in the next tool; files are not automatically transferred.',
  },
  image: {
    heading:'Prepare a photo for sharing',
    intro:'Review a photo before publishing it or sending it to someone else.',
    steps:[
      ['image-metadata-viewer','Inspect supported information stored in the file.'],
      ['image-exif-remover','Remove supported hidden metadata and inspect the resulting copy.'],
      ['image-compressor','Reduce the file size if the destination requires it.'],
    ],
    caution:'Check the downloaded picture and its metadata; visible addresses, faces or other identifying details can remain. Each step is separate: download the result and select it in the next tool; files are not automatically transferred.',
  },
  data: {
    heading:'Prepare CSV data for a JSON import',
    intro:'Review rows and fields before converting data for an application or developer workflow.',
    steps:[
      ['csv-viewer','Inspect headers, rows and the delimiter.'],
      ['csv-to-json','Convert with the desired columns and value types; preserve identifiers such as leading-zero codes.'],
      ['json-validator','Check that the resulting JSON is syntactically valid.'],
    ],
    caution:'Compare a few records against the original; syntax validation does not certify the meaning of the data. Each step is separate: copy or download the result, then paste or select it in the next tool; data is not automatically transferred.',
  },
};
for(const [category, journey] of Object.entries(categoryJourneys)) {
  if(!journey.steps.length || journey.steps.some(([id,note])=>!toolById.has(id)||!isText(note))) throw Error('Invalid category journey: '+category);
}
