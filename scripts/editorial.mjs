// Build-only editorial inventory; never served by the production package.
import { readFileSync } from 'node:fs';
import { tools, toolById } from '../assets/js/registry.js';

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
export const articlesForTool = id => articles.filter(a=>a.relatedTools.includes(id));
export const articlesForCategory = id => articles.filter(a=>a.relatedTools.some(tool=>toolById.get(tool).categories.includes(id)));
export const editorialTool = tool => {
  const entry = toolContent[tool.id];
  if (!entry) return tool;
  return {...tool, ...(entry.description ? {description:entry.description}:{}), ...(entry.title ? {seoTitle:entry.title}:{}), ...(entry.modified ? {modified:entry.modified}:{}), guide:[...tool.guide,...entry.sections]};
};
