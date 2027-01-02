// =============================================================================
// iHaveTools — PDF tools: pdf-merge, pdf-split.
// Uses pdf-lib (vendored locally at /assets/vendor/pdf-lib.min.js, lazy-loaded
// only when a PDF action runs). All processing happens in the browser.
// =============================================================================
import { h, field, input, textarea, select, switchChip, segControl, btn, actionsRow, resultPanel, statusLine, statsGrid, toast, readFile, downloadBlob, fmtBytes, dropzone, filePill, privacyNote, mountTool } from '../ui.js';

/* ── pdf-lib lazy loader ── */
let libPromise = null;
export function loadPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (libPromise) return libPromise;
  libPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/assets/vendor/pdf-lib.min.js';
    s.onload = () => { if (window.PDFLib) resolve(window.PDFLib); else { libPromise = null; reject(new Error('The PDF library loaded but did not initialise.')); } };
    s.onerror = () => { libPromise = null; reject(new Error('Could not load the PDF engine. Check your connection and try again.')); };
    document.head.append(s);
  });
  return libPromise;
}

/* ── pure helpers (unit-tested) ── */
export function parseRanges(text, pageCount, maxPages = Infinity) {
  const s = String(text).trim();
  if (!s) throw new Error('Enter the pages to extract, for example: 1-3, 7, 11-13');
  const wanted = new Set();
  for (const partRaw of s.split(',')) {
    const part = partRaw.trim();
    if (!part) continue;
    const m = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (m) {
      let a = Number(m[1]), b = Number(m[2]);
      if (a > b) [a, b] = [b, a];
      if (a < 1) throw new Error(`Range “${part}” starts before page 1.`);
      if (b > pageCount) throw new Error(`Range “${part}” exceeds the document (${pageCount} pages).`);
      for (let p = a; p <= b; p++) { wanted.add(p); if (wanted.size > maxPages) throw new Error(`Select at most ${maxPages} pages for ZIP output.`); }
    } else if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p < 1) throw new Error('Page numbers start at 1.');
      if (p > pageCount) throw new Error(`Page ${p} does not exist — this document has ${pageCount} pages.`);
      wanted.add(p);
      if (wanted.size > maxPages) throw new Error(`Select at most ${maxPages} pages for ZIP output.`);
    } else throw new Error(`“${part}” is not a page or range. Use forms like 3 or 4-9, separated by commas.`);
  }
  const list = [...wanted].sort((a, b) => a - b);
  if (!list.length) throw new Error('No pages selected.');
  return list;
}
/** Extract a bounded set of PDF.js text-layer pages without fetching external URLs.
 * Text item order and whitespace are approximate; this is not OCR. */
export async function extractPdfText(document, pages, isCurrent = () => true) {
  if (!document || !Number.isInteger(document.numPages) || document.numPages < 1 || document.numPages > 1000) throw new Error('PDF must contain between 1 and 1,000 pages.');
  if (!Array.isArray(pages) || !pages.length || pages.length > 50 || pages.some((n, i) => !Number.isInteger(n) || n < 1 || n > document.numPages || (i > 0 && n <= pages[i - 1]))) throw new Error('Select 1 to 50 distinct pages in ascending order.');
  const maxChars = 1000000, maxItems = 200000;
  let total = 0, items = 0;
  const sections = [];
  const current = () => { if (!isCurrent()) throw new Error('Extraction cancelled because the input changed.'); };
  for (const pageNumber of pages) {
    current();
    const page = await document.getPage(pageNumber);
    let reader;
    try {
      current();
      reader = page.streamTextContent().getReader();
      const parts = [];
      for (;;) {
        current();
        const chunk = await reader.read();
        current();
        if (chunk.done) break;
        if (!Array.isArray(chunk.value?.items)) throw new Error('Could not read PDF text items.');
        for (const item of chunk.value.items) {
          if (++items > maxItems) throw new Error('Text extraction exceeds the 200,000-item limit.');
          if (typeof item.str !== 'string') continue;
          const text = item.str + (item.hasEOL ? '\n' : '');
          total += text.length;
          if (total > maxChars) throw new Error('Extracted text exceeds the 1,000,000-character limit.');
          parts.push(text);
        }
      }
      sections.push({page: pageNumber, text: parts.join('')});
    } finally {
      if (reader) { try { await reader.cancel(); } catch {} }
      page.cleanup();
    }
  }
  current();
  return sections;
}

/** Page numbers for rotation scopes refer to the original PDF. */
export function pdfRotationTargets(scope, pageCount, ranges = '') {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) throw new Error('The PDF has no pages.');
  if (scope === 'range') return parseRanges(ranges, pageCount);
  if (!['all','odd','even'].includes(scope)) throw new Error('Choose a valid rotation scope.');
  const pages = Array.from({length:pageCount}, (_,i)=>i+1).filter(n=>scope === 'all' || n % 2 === (scope === 'odd' ? 1 : 0));
  if (!pages.length) throw new Error('No pages match the selected scope.');
  return pages;
}

/** Common ZIP page selections, bounded before materializing output. */
export function pdfImagePresetPages(scope, pageCount) {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1 || pageCount > 1000) throw new Error('PDF must contain between 1 and 1,000 pages.');
  if (!['all','odd','even'].includes(scope)) throw new Error('Choose a valid page selection.');
  const count = scope === 'all' ? pageCount : scope === 'odd' ? Math.ceil(pageCount / 2) : Math.floor(pageCount / 2);
  if (!count) throw new Error('No pages match this selection.');
  if (count > 20) throw new Error('Selection exceeds 20 pages per ZIP. Enter a smaller page range instead.');
  return Array.from({length:count}, (_,i) => scope === 'all' ? i + 1 : scope === 'odd' ? i * 2 + 1 : i * 2 + 2);
}

/** Optional merge ranges are deduplicated and sorted, with a strict output cap. */
export function mergePageSelection(selection, pageCount, remaining = 500) {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) throw new Error('The PDF has no pages.');
  if (!Number.isSafeInteger(remaining) || remaining < 0 || remaining > 500) throw new Error('Invalid merge page limit.');
  const value = String(selection).trim();
  if (!value) {
    if (pageCount > remaining) throw new Error('Merge supports at most 500 selected pages across all files.');
    return Array.from({length:pageCount}, (_, i) => i);
  }
  if (value.split(',').some(part => !part.trim())) throw new Error('Enter pages or ranges separated by commas, without empty items.');
  try { return parseRanges(value, pageCount, remaining).map(page => page - 1); }
  catch (err) { if (/Select at most/.test(err.message)) throw new Error('Merge supports at most 500 selected pages across all files.'); throw err; }
}

/** Consecutive one-based page groups, bounded for client-side ZIP generation. */
export function splitPageGroups(pageCount, groupSize) {
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100) throw new Error('ZIP splitting supports 1 to 100 pages. Use Extract pages for larger documents.');
  if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > 100) throw new Error('Pages per file must be a whole number from 1 to 100.');
  const groups = [];
  for (let start = 1; start <= pageCount; start += groupSize) groups.push(Array.from({length: Math.min(groupSize, pageCount - start + 1)}, (_, i) => start + i));
  return groups;
}
/** Explicit ZIP selections are limited by total copied pages, including overlaps. */
export function selectedPdfGroups(mode, pageCount, selection, groupSize, custom) {
  if (!Number.isSafeInteger(pageCount) || pageCount < 1) throw new Error('The PDF has no pages.');
  if (mode === 'custom') {
    const parts = String(custom).split(';');
    if (parts.some(part => !part.trim() || part.split(',').some(piece => !piece.trim()))) throw new Error('Enter each custom group as pages or ranges, separated by semicolons.');
    if (parts.length > 100) throw new Error('ZIP output supports at most 100 page copies.');
    let total = 0;
    return parts.map(part => {
      const pages = parseRanges(part, pageCount, 100 - total);
      total += pages.length;
      return pages;
    });
  }
  if (!['each', 'groups'].includes(mode)) throw new Error('Choose a valid split mode.');
  if (mode === 'groups' && (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > 100)) throw new Error('Pages per file must be a whole number from 1 to 100.');
  let pages;
  if (String(selection).trim()) pages = parseRanges(selection, pageCount, 100);
  else {
    if (pageCount > 100) throw new Error('ZIP splitting supports 1 to 100 pages. Enter a smaller page selection.');
    pages = Array.from({length:pageCount}, (_, i) => i + 1);
  }
  const size = mode === 'each' ? 1 : groupSize, groups = [];
  for (let i = 0; i < pages.length; i += size) groups.push(pages.slice(i, i + size));
  return groups;
}
export function describeBytes(n) { return fmtBytes(n); }

/** Fit an image inside a page rect, preserving aspect ratio (PDF points). */
export function fitRect(imgW, imgH, pageW, pageH, margin = 0) {
  if (!(imgW > 0 && imgH > 0)) throw new Error('Image has no dimensions.');
  const availW = pageW - margin * 2, availH = pageH - margin * 2;
  if (availW <= 0 || availH <= 0) throw new Error('Margin is larger than the page.');
  const scale = Math.min(availW / imgW, availH / imgH);
  const w = imgW * scale, h = imgH * scale;
  return { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h };
}

/** Validated PDF raster export settings shared by single and ZIP paths. */
export function pdfRasterOptions(scale, format, quality, color, rotation) {
  if (![1,1.5,2,3].includes(scale) || !['png','jpeg'].includes(format) || !['color','gray'].includes(color) || ![0,90,180,270].includes(rotation)) throw new Error('Choose valid image output settings.');
  if (format === 'jpeg' && (!Number.isInteger(quality) || quality < 1 || quality > 100)) throw new Error('JPEG quality must be a whole number from 1 to 100.');
  return {scale, format, quality:format === 'jpeg' ? quality / 100 : undefined, color, rotation};
}
export function grayscalePixels(data) {
  for (let i = 0; i < data.length; i += 4) {
    const luminance = Math.round(0.2126 * data[i] + 0.7152 * data[i+1] + 0.0722 * data[i+2]);
    data[i] = data[i+1] = data[i+2] = luminance;
  }
  return data;
}
function rasterGrayscale(ctx, width, height) {
  const pixels = ctx.getImageData(0, 0, width, height);
  grayscalePixels(pixels.data); ctx.putImageData(pixels, 0, 0);
}

/** Inspect PNG dimensions before pdf-lib inflates PNG data; null for non-PNG. */
export function preflightPngDimensions(buffer) {
  const bytes = new Uint8Array(buffer);
  const signature = [137,80,78,71,13,10,26,10];
  if (bytes.length < 8 || !signature.every((n,i) => bytes[i] === n)) return null;
  if (bytes.length < 24 || bytes[8] !== 0 || bytes[9] !== 0 || bytes[10] !== 0 || bytes[11] !== 13 || bytes[12] !== 73 || bytes[13] !== 72 || bytes[14] !== 68 || bytes[15] !== 82) throw new Error('PNG has an invalid or truncated header.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16), height = view.getUint32(20);
  if (!width || !height || width * height > 40000000) throw new Error('PNG exceeds 40 million pixels or has invalid dimensions.');
  return {width, height};
}

/** Page geometry in points. Image-size mode uses one point per pixel. */
export function imagePdfLayout(width, height, size, orientation, margin) {
  if (![width,height].every(n => Number.isSafeInteger(n) && n > 0) || width * height > 40000000) throw new Error('Image exceeds 40 million pixels or has invalid dimensions.');
  if (!['a4','letter','original'].includes(size) || !['auto','portrait','landscape'].includes(orientation) || !Number.isInteger(margin) || margin < 0 || margin > 144) throw new Error('Choose a valid orientation and a whole margin from 0 to 144 points.');
  if (size === 'original') {
    if (width > 14400 || height > 14400) throw new Error('Image-size pages are limited to 14,400 points per side.');
    return {width, height, rect:{x:0,y:0,width,height}};
  }
  let [w,h] = size === 'a4' ? [595.28,841.89] : [612,792];
  if (orientation === 'landscape' || (orientation === 'auto' && width > height)) [w,h]=[h,w];
  return {width:w,height:h,rect:fitRect(width,height,w,h,margin)};
}

/** Copy selected pages in order and add clockwise rotations; does not alter input. */
export async function organizePdf(PDFLib, source, pages, numbering = null) {
  if (!pages.length) throw new Error('Keep at least one page.');
  const count = source.getPageCount();
  if (pages.some((p) => !Number.isInteger(p.index) || p.index < 0 || p.index >= count || ![0, 90, 180, 270].includes(p.rotation))) throw new Error('Invalid page selection or rotation.');
  if (numbering) {
    numbering = { position: 'bottom-center', size: 12, color: 'black', skipFirst: false, ...numbering };
    if (typeof numbering.skipFirst !== 'boolean' || !['top-left','top-center','top-right','bottom-left','bottom-center','bottom-right'].includes(numbering.position) || !['black','white'].includes(numbering.color) || !Number.isInteger(numbering.size) || numbering.size < 8 || numbering.size > 36) throw new Error('Choose a valid number position, color and whole font size from 8 to 36 points.');
    const numberedCount = pages.length - (numbering.skipFirst ? 1 : 0);
    if (!numberedCount) throw new Error('At least one output page must be numbered; disable skip first page.');
    if (!Number.isInteger(numbering.start) || numbering.start < 1 || numbering.start + numberedCount - 1 > 999999) throw new Error('Starting number must be a whole number from 1 to 999999, and the final number must not exceed 999999.');
  }
  const out = await PDFLib.PDFDocument.create();
  const copied = await out.copyPages(source, pages.map((p) => p.index));
  const font = numbering ? await out.embedFont(PDFLib.StandardFonts.Helvetica) : null;
  copied.forEach((page, i) => {
    const angle = ((page.getRotation().angle + pages[i].rotation) % 360 + 360) % 360;
    page.setRotation(PDFLib.degrees(angle));
    if (numbering && !(numbering.skipFirst && i === 0)) {
      const box = page.getCropBox(), media = page.getMediaBox();
      if (![0,90,180,270].includes(angle) || ![box.x, box.y, box.width, box.height, media.x, media.y, media.width, media.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0 || box.x < media.x || box.y < media.y || box.x + box.width > media.x + media.width || box.y + box.height > media.y + media.height) throw new Error(`Page ${i + 1} has an unsupported crop box or rotation.`);
      const text = String(numbering.start + i - (numbering.skipFirst ? 1 : 0)), size = numbering.size, margin = 18;
      const width = angle % 180 ? box.height : box.width, height = angle % 180 ? box.width : box.height;
      const textWidth = font.widthOfTextAtSize(text, size);
      if (width < textWidth + margin * 2 || height < margin * 2 + size) throw new Error(`Page ${i + 1} is too small for a page number.`);
      const [vertical, horizontal] = numbering.position.split('-');
      const x = horizontal === 'left' ? margin : horizontal === 'right' ? width - margin - textWidth : (width - textWidth) / 2;
      const y = vertical === 'top' ? height - margin - font.heightAtSize(size, { descender: false }) : margin;
      const [px, py] = angle === 0 ? [x,y] : angle === 90 ? [box.width-y,x] : angle === 180 ? [box.width-x,box.height-y] : [y,box.height-x];
      page.drawText(text, { x: box.x + px, y: box.y + py, size, font, rotate: PDFLib.degrees(angle), color: numbering.color === 'white' ? PDFLib.rgb(1,1,1) : PDFLib.rgb(0,0,0) });
    }
    out.addPage(page);
  });
  return out.save();
}

/** Report raw PDF boxes and UserUnit; dimensions are not assumed to be print dimensions. */
export function inspectPdfPages(PDFLib, doc) {
  const count = doc.getPageCount();
  if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('Page inspection supports PDFs with 1 to 1,000 pages.');
  return doc.getPages().map((page, index) => {
    const media = page.getMediaBox(), crop = page.getCropBox(), rotation = page.getRotation().angle;
    const rawUnit = page.node.get(PDFLib.PDFName.of('UserUnit'));
    const unit = rawUnit === undefined ? 1 : rawUnit instanceof PDFLib.PDFNumber ? rawUnit.asNumber() : null;
    const validBox = box => [box.x,box.y,box.width,box.height].every(Number.isFinite) && box.width > 0 && box.height > 0;
    const validUnit = Number.isFinite(unit) && unit > 0 && unit <= 75000;
    const validRotation = Number.isFinite(rotation) && Number.isInteger(rotation) && rotation % 90 === 0;
    const contained = validBox(media) && validBox(crop) && crop.x >= media.x && crop.y >= media.y && crop.x + crop.width <= media.x + media.width && crop.y + crop.height <= media.y + media.height;
    return {page:index + 1, media, crop, rotation, userUnit:unit, interpretable: validUnit && validRotation && contained};
  });
}

/** Add a centered horizontal watermark on selected pages, preserving the source document.
 * Does not remove information, verify signatures or guarantee PDF feature preservation. */
export async function watermarkPdf(PDFLib, doc, pages, options) {
  const {text, size, opacity} = options || {};
  if (typeof text !== 'string' || !/^[ -~]{1,100}$/.test(text) || !text.trim()) throw new Error('Enter 1 to 100 printable ASCII characters for the watermark.');
  if (!Number.isInteger(size) || size < 8 || size > 144 || !Number.isFinite(opacity) || opacity < 0.1 || opacity > 1) throw new Error('Choose a whole font size from 8 to 144 and opacity from 0.1 to 1.');
  const info = inspectPdfPages(PDFLib, doc);
  if (!Array.isArray(pages) || !pages.length || pages.length > 100 || pages.some((n, i) => !Number.isInteger(n) || n < 1 || n > info.length || (i && n <= pages[i-1]))) throw new Error('Select 1 to 100 distinct pages in ascending order.');
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const textWidth = font.widthOfTextAtSize(text, size), textHeight = font.heightAtSize(size, {descender:false});
  const placements = pages.map(n => {
    const {crop, rotation, userUnit, interpretable} = info[n - 1];
    if (!interpretable || userUnit !== 1) throw new Error(`Page ${n} has unsupported geometry or UserUnit.`);
    const angle = ((rotation % 360) + 360) % 360;
    const width = angle % 180 ? crop.height : crop.width, height = angle % 180 ? crop.width : crop.height;
    if (textWidth + 36 > width || textHeight + 36 > height) throw new Error(`Watermark is too large for page ${n}. Reduce the font size or text length.`);
    const x = (width - textWidth) / 2, y = (height - textHeight) / 2;
    const [px,py] = angle === 0 ? [x,y] : angle === 90 ? [crop.width-y,x] : angle === 180 ? [crop.width-x,crop.height-y] : [y,crop.height-x];
    return {page:doc.getPage(n - 1), x:crop.x + px, y:crop.y + py, angle};
  });
  for (const place of placements) place.page.drawText(text, {x:place.x,y:place.y,size,font,opacity,rotate:PDFLib.degrees(place.angle),color:PDFLib.rgb(0,0,0)});
  return doc.save();
}

/* ── shared UI bits ── */
function makeZone(multiple, onFiles, label, onReject) {
  const zone = dropzone({ accept: 'application/pdf,.pdf', multiple, title: label || 'Choose a PDF or drop it here', sub: 'Processed locally with pdf-lib — never uploaded', onReject, onFiles: (files) => { onFiles(multiple ? files : files.slice(0, 1)); zone.querySelector('input[type=file]').value = ''; } });
  return zone;
}
function pdfFilesRow(file, onRemove = () => {}) {
  const row = h('div', { class: 'file-row', dataset: { name: file.name } },
    h('span', { class: 'fr-name', text: file.name }),
    h('span', { class: 'fr-size', text: fmtBytes(file.size) }),
    h('span', { class: 'fr-actions' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Move up', onclick: (e) => { moveRow(e, -1); onRemove(); } }, '↑'),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Move down', onclick: (e) => { moveRow(e, 1); onRemove(); } }, '↓'),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Remove', onclick: () => { row.remove(); onRemove(); } }, '✕')));
  row.file = file;
  return row;
}
function moveRow(e, dir) {
  const row = e.target.closest('.file-row');
  const parent = row.parentElement;
  if (dir < 0 && row.previousElementSibling) parent.insertBefore(row, row.previousElementSibling);
  if (dir > 0 && row.nextElementSibling) parent.insertBefore(row.nextElementSibling, row);
}

/** Read only selected PDF Info fields. No conclusions about provenance or privacy. */
export function inspectPdfInfo(doc, filename, size) {
  const fields=[['File',()=>filename],['Bytes',()=>String(size)],['Pages',()=>String(doc.getPageCount())],['Title',()=>doc.getTitle()],['Author',()=>doc.getAuthor()],['Subject',()=>doc.getSubject()],['Keywords',()=>doc.getKeywords()],['Creator',()=>doc.getCreator()],['Producer',()=>doc.getProducer()],['Creation date',()=>doc.getCreationDate()],['Modification date',()=>doc.getModificationDate()]];
  return fields.map(([label,get])=>{let value;try{value=get();if(value instanceof Date)value=Number.isNaN(value.getTime())?'Unreadable date':value.toISOString();else value=value==null?'Not present or unreadable':String(value);}catch{value='Unreadable';}if(value.length>10000)value=value.slice(0,10000)+' … [truncated]';value=value.replace(/[\\\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, c => c === '\\' ? '\\\\' : `\\u${c.charCodeAt(0).toString(16).padStart(4,'0')}`);return `${label}: ${value}`;}).join('\n');
}

const defs = {
  'pdf-text-extractor'(root) {
    let file=null, revision=0, task=null;
    const status=statusLine('Choose a PDF to begin.');
    const pages=input({type:'text',value:'1',placeholder:'e.g. 1-3, 7'});
    const out=resultPanel({label:'Extracted PDF text',download:true,downloadName:'pdf-text.txt'});
    const cancel=()=>{ revision++; out.placeholder(); if(task){try{Promise.resolve(task.destroy()).catch(()=>{});}catch{} task=null;} };
    window.addEventListener('pagehide',cancel,{once:true});
    pages.addEventListener('input',()=>{cancel();status.set('Page selection changed. Extract again.');});
    const zone=dropzone({accept:'.pdf,application/pdf',title:'Choose a PDF file',sub:'One unencrypted PDF up to 20 MiB, processed locally.',onReject:()=>{cancel();file=null;zone.clear();status.set('Choose a PDF no larger than 20 MiB.','error');},onFiles:files=>{
      cancel();zone.clear();const f=files[0];
      if(!f || !(/\.pdf$/i.test(f.name)||f.type==='application/pdf') || f.size>20*1024*1024){file=null;status.set('Choose a PDF no larger than 20 MiB.','error');return;}
      file=f;status.set(`PDF selected: ${f.name}. Choose pages and extract.`, 'info');
    }});
    const run=async()=>{
      if(!file){status.set('Choose a PDF first.','warning');return;}
      cancel(); const token=revision, chosen=file, selection=pages.value, current=()=>token===revision;
      status.set('Extracting text locally…');
      try{
        if(selection.length>2000)throw new Error('Page selection exceeds 2,000 characters.');
        const lib=await import('/assets/vendor/pdfjs.min.mjs');if(!current())return;
        lib.GlobalWorkerOptions.workerSrc='/assets/vendor/pdfjs.worker.min.mjs';
        const bytes=await readFile(chosen,'buffer');if(!current())return;
        const loading=lib.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableXfa:false,useSystemFonts:false,disableFontFace:true});task=loading;
        const doc=await loading.promise;if(!current())return;
        if(doc.numPages<1||doc.numPages>1000)throw new Error('PDF must contain between 1 and 1,000 pages.');
        let selected;try{selected=parseRanges(selection,doc.numPages,50);}catch(e){throw new Error(e.message.replace('for ZIP output','for text extraction'));}
        const result=await extractPdfText(doc,selected,current);if(!current())return;
        const report=result.map(p=>`--- Page ${p.page} ---\n${p.text || '[No extractable text found]'}`).join('\n\n');
        out.set(report);status.set('Text layer extracted. Scans need OCR; reading order and spacing may be inaccurate.','success');
      }catch(e){if(current()){out.placeholder();status.set(/password/i.test(`${e.name} ${e.message}`)?'Password-protected PDFs are not supported.':`Could not extract text: ${e.message}`, 'error');}}
      finally{if(current() && task){const finished=task;task=null;try{await finished.destroy();}catch{}}}
    };
    root.append(zone,field({label:'Pages to extract',control:pages,hint:'Enter up to 50 pages, for example 1-3, 7. Pages are reported in document order.'}),actionsRow(btn({label:'Extract text',onClick:run}),btn({label:'Clear PDF',variant:'ghost',onClick:()=>{cancel();file=null;zone.clear();status.set('Cleared.');}})),status,out.panel,h('p',{class:'hint',text:'Text layer only, not OCR. Scanned pages may have no text; columns, symbols, spacing and reading order can be wrong. Review the output.'}));
  },

  'pdf-text-watermark'(root) {
    let file=null,revision=0;
    const status=statusLine('Choose a PDF to begin.'),pages=input({type:'text',value:'1',placeholder:'e.g. 1-3, 7'}),text=input({type:'text',value:'DRAFT',maxlength:100}),size=input({type:'number',min:8,max:144,step:1,value:'36'}),opacity=input({type:'number',min:0.1,max:1,step:0.1,value:'0.5'});
    const invalidate=()=>{revision++;};
    window.addEventListener('pagehide',invalidate,{once:true});
    for(const control of [pages,text,size,opacity])control.addEventListener('input',()=>{invalidate();status.set('Settings changed. Export again.');});
    const zone=dropzone({accept:'.pdf,application/pdf',title:'Choose a PDF file',sub:'One unencrypted PDF up to 20 MiB, processed locally.',onReject:()=>{invalidate();file=null;zone.clear();status.set('Choose a PDF no larger than 20 MiB.','error');},onFiles:files=>{
      invalidate();zone.clear();const f=files[0];
      if(!f||!(/\.pdf$/i.test(f.name)||f.type==='application/pdf')||f.size>20*1024*1024){file=null;status.set('Choose a PDF no larger than 20 MiB.','error');return;}
      file=f;status.set(`PDF selected: ${f.name}. Review the settings and export.`);
    }});
    const run=async()=>{
      if(!file){status.set('Choose a PDF first.','warning');return;}
      const token=++revision, chosen=file, selection=pages.value, options={text:text.value,size:size.value===''?NaN:Number(size.value),opacity:opacity.value===''?NaN:Number(opacity.value)},current=()=>token===revision;
      status.set('Creating watermarked PDF locally…');
      try{
        if(selection.length>2000)throw new Error('Page selection exceeds 2,000 characters.');
        const lib=await loadPdfLib();if(!current())return;
        const bytes=await readFile(chosen,'buffer');if(!current())return;
        const doc=await lib.PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:false});if(!current())return;
        let selected;try{selected=parseRanges(selection,doc.getPageCount(),100);}catch(e){throw new Error(e.message.replace('for ZIP output','for watermarking'));}
        const output=await watermarkPdf(lib,doc,selected,options);if(!current())return;
        const saved=downloadBlob(new Blob([output],{type:'application/pdf'}),`watermarked-${chosen.name.replace(/\.pdf$/i,'')}.pdf`);
        status.set(saved?'Download requested. Review every exported page and retain the original.':'Could not request the download in this browser.',saved?'success':'error');
      }catch(e){if(current())status.set(`Could not watermark this PDF: ${e.message}. Encrypted or damaged PDFs may not be supported.`, 'error');}
    };
    root.append(zone,field({label:'Pages to watermark',control:pages,hint:'Up to 100 pages, for example 1-3, 7.'}),field({label:'Watermark text',control:text,hint:'1–100 printable ASCII characters. Centered horizontally in black.'}),h('div',{class:'field-row'},field({label:'Font size (points)',control:size}),field({label:'Opacity',control:opacity,hint:'0.1 (faint) to 1 (opaque).'})),actionsRow(btn({label:'Export watermarked PDF',icon:'download',onClick:run}),btn({label:'Clear PDF',variant:'ghost',onClick:()=>{invalidate();file=null;zone.clear();status.set('Cleared.');}})),status,h('p',{class:'hint',text:'Watermarks are not redaction or access control. They may cover content. PDF edits can invalidate signatures or affect forms, bookmarks and other features. Review the exported PDF and keep the original.'}));
  },

  'pdf-page-size-inspector'(root) {
    const out = resultPanel({label:'PDF page sizes',download:true,downloadName:'pdf-page-sizes.txt'}), status = statusLine('Choose a PDF to inspect.');
    let revision = 0;
    const reset = () => { revision++; out.placeholder(); };
    window.addEventListener('pagehide',reset,{once:true});
    const zone = dropzone({accept:'.pdf,application/pdf',title:'Choose a PDF file',sub:'One unencrypted PDF up to 20 MiB. Processed locally.',onReject:()=>{reset();zone.clear();status.set('Choose a PDF no larger than 20 MiB.','error');},onFiles:async files=>{
      reset(); zone.clear(); const token=revision;
      try {
        const file=files[0];
        if (!file || !(/\.pdf$/i.test(file.name) || file.type === 'application/pdf') || file.size > 20*1024*1024) throw new Error('Choose a PDF no larger than 20 MiB.');
        status.set('Reading PDF locally…');
        const lib=await loadPdfLib(); if (token!==revision) return;
        const bytes=await readFile(file,'buffer'); if (token!==revision) return;
        const doc=await lib.PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:false}); if (token!==revision) return;
        const pages=inspectPdfPages(lib,doc);
        const num=n=>Number.isFinite(n) ? String(Math.round(n*1000)/1000) : 'unreadable';
        const box=b=>`x=${num(b.x)}, y=${num(b.y)}, width=${num(b.width)}, height=${num(b.height)}`;
        const lines=['PDF page geometry','Box values are raw PDF user-space units; 72 units/inch only when UserUnit is 1. Print scaling may change physical output.',''];
        for (const p of pages) {
          lines.push(`Page ${p.page}`,`  MediaBox: ${box(p.media)}`,`  CropBox: ${box(p.crop)}`,`  Rotation: ${num(p.rotation)} degrees`,`  UserUnit: ${p.userUnit === null ? 'unreadable' : num(p.userUnit)}`);
          if (p.interpretable) {
            const angle=((p.rotation%360)+360)%360, w=(angle%180?p.crop.height:p.crop.width)*p.userUnit, h=(angle%180?p.crop.width:p.crop.height)*p.userUnit;
            lines.push(`  Visible crop size after rotation: ${num(w/72)} × ${num(h/72)} inches (${num(w*25.4/72)} × ${num(h*25.4/72)} mm), before print scaling`);
          } else lines.push('  Physical size unavailable: unsupported or invalid geometry / UserUnit.');
          lines.push('');
        }
        out.set(lines.join('\n')); status.set(`Inspected ${pages.length} pages. Print scaling may change output size.`, 'success');
      } catch(e) { if(token===revision){out.placeholder(); status.set(`Could not inspect this PDF: ${e.message}. Encrypted or damaged PDFs may not be supported.`, 'error');} }
    }});
    root.append(zone,actionsRow(btn({label:'Clear PDF',variant:'ghost',onClick:()=>{reset();zone.clear();status.set('Cleared.');}})),status,out.panel,h('p',{class:'hint',text:'Shows page boxes, rotation and UserUnit; not a print preview. Does not modify the document. Encrypted and some malformed files are unsupported.'}));
  },
  'pdf-metadata-viewer'(root) {
    const out=resultPanel({label:'PDF document info'}),status=statusLine('Choose a PDF to inspect.');let revision=0;
    const reset=()=>{revision++;out.placeholder();}; window.addEventListener('pagehide',reset,{once:true});
    const zone=dropzone({accept:'.pdf,application/pdf',title:'Choose a PDF file',sub:'One PDF, up to 20 MiB. Read locally.',onReject:()=>{reset();zone.clear();status.set('Choose a PDF no larger than 20 MiB.','error');},onFiles:async files=>{zone.clear();const token=++revision;out.placeholder();try{
      const file=files[0];if(!file||!(/\.pdf$/i.test(file.name)||file.type==='application/pdf'))throw new Error('Choose a PDF file.');if(file.size>20*1024*1024)throw new Error('PDF exceeds 20 MiB.');status.set('Reading PDF locally…');
      const lib=await loadPdfLib();if(token!==revision)return;const bytes=await readFile(file,'buffer');if(token!==revision)return;
      const doc=await lib.PDFDocument.load(bytes,{updateMetadata:false,ignoreEncryption:false});if(token!==revision)return;
      out.set(inspectPdfInfo(doc,file.name,file.size));status.set('Document Info only. XMP, attachments, comments and other hidden data are not inspected; metadata can be edited.','info');
    }catch(e){if(token===revision){out.placeholder();status.set(`Could not inspect this PDF: ${e.message}. Encrypted or damaged PDFs may not be supported.`,'error');}}}});
    root.append(zone,actionsRow(btn({label:'Clear PDF',variant:'ghost',onClick:()=>{reset();zone.clear();status.set('Cleared.');}})),status,out.panel,h('p',{class:'hint',text:'Document Info fields only; this is not a metadata remover, forensic inspection or authenticity check. Other metadata may remain unseen.'}));
  },

  'pdf-to-image'(root) {
    // PDF.js 6.5.438, Apache-2.0. Module and worker are local, lazy-loaded.
    let file = null, doc = null, loading = null, rendering = null, revision = 0, job = 0, result = null, imageUrl = null;
    const status = statusLine('Choose a PDF to begin.');
    const info = h('p', { class: 'hint' });
    const preview = h('div', {});
    const page = input({ type: 'number', min: 1, step: 1, value: '1' });
    const ranges = input({ type: 'text', placeholder: 'e.g. 1-3, 7', value: '1' });
    const scale = select({ options: [{v:'1',t:'Standard (72 DPI)'},{v:'1.5',t:'Medium (108 DPI)'},{v:'2',t:'High (144 DPI)'},{v:'3',t:'Very high (216 DPI)'}], value: '1.5' });
    const format = select({ options: [{v:'png',t:'PNG'}, {v:'jpeg',t:'JPEG'}], value:'png' });
    const quality = input({type:'number',min:1,max:100,step:1,value:'92',disabled:true});
    const color = select({options:[{v:'color',t:'Color'},{v:'gray',t:'Grayscale'}],value:'color'});
    const rotation = select({options:[{v:'0',t:'No extra rotation'},{v:'90',t:'90° clockwise'},{v:'180',t:'180°'},{v:'270',t:'270° clockwise'}],value:'0'});
    const readOptions = () => pdfRasterOptions(Number(scale.value),format.value,quality.value === '' ? NaN : Number(quality.value),color.value,Number(rotation.value));
    const download = btn({ label: 'Download image', icon: 'download', variant: 'secondary', onClick: () => {
      if (!result || result.kind !== 'image') { status.set('Render a page before downloading.', 'warning'); return; }
      const ok = downloadBlob(result.blob, result.name);
      status.set(ok ? 'Download requested. Check that your browser saved it.' : 'Could not request the download in this browser.', ok ? 'success' : 'error');
    } });
    download.disabled = true;
    const zipDownload = btn({ label: 'Download ZIP', icon: 'download', variant: 'secondary', onClick: () => {
      if (!result || result.kind !== 'zip') return;
      const ok = downloadBlob(result.blob, result.name);
      status.set(ok ? 'ZIP download requested. Check that your browser saved it.' : 'Could not request the download in this browser.', ok ? 'success' : 'error');
    } });
    zipDownload.disabled = true;
    const clearResult = () => { result = null; download.disabled = true; zipDownload.disabled = true; preview.replaceChildren(); if (imageUrl) URL.revokeObjectURL(imageUrl); imageUrl = null; };
    const cancelRender = () => { job++; if (rendering) { try { rendering.cancel(); } catch {} rendering = null; } clearResult(); };
    const destroy = object => { if (object) { try { Promise.resolve(object.destroy()).catch(() => {}); } catch {} } };
    const reset = () => { revision++; cancelRender(); destroy(loading); loading = null; destroy(doc); doc = null; file = null; info.textContent = ''; };
    const zone = dropzone({ accept: '.pdf,application/pdf', title: 'Choose a PDF or drop it here', sub: 'One PDF, up to 20 MiB; processed locally.', onReject: () => { reset(); zone.clear(); status.set('Selection rejected. Choose a PDF no larger than 20 MiB.', 'error'); }, onFiles: async files => {
      const chosen = files[0]; reset(); zone.clear();
      if (!chosen || !/\.pdf$/i.test(chosen.name) || chosen.size > 20 * 1024 * 1024) { status.set('Choose a .pdf file no larger than 20 MiB.', 'error'); return; }
      const token = revision; status.set('Opening PDF locally…', 'info');
      try {
        const lib = await import('/assets/vendor/pdfjs.min.mjs');
        if (token !== revision) return;
        lib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs.worker.min.mjs';
        const bytes = await readFile(chosen, 'buffer'); if (token !== revision) return;
        const task = lib.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, useSystemFonts: true, enableXfa: false });
        loading = task;
        const loaded = await task.promise;
        if (token !== revision) { destroy(loaded); return; }
        loading = null;
        if (loaded.numPages < 1 || loaded.numPages > 1000) { destroy(loaded); throw new Error('PDF must contain between 1 and 1,000 pages.'); }
        doc = loaded; file = chosen; page.value = '1'; ranges.value = '1'; page.max = String(loaded.numPages);
        info.textContent = `${chosen.name} · ${loaded.numPages} pages. Preview one page or select pages for a ZIP.`;
        status.set('PDF opened. Choose a page and render it.', 'success');
      } catch (e) { if (token === revision) { destroy(loading); loading = null; status.set(/password/i.test(`${e.name} ${e.message}`) ? 'Password-protected PDFs are not supported.' : 'Could not open this PDF or load the renderer. Try an unprotected PDF in a current browser.', 'error'); } }
    } });
    const changePage = delta => {
      if (!doc || !file) { status.set('Choose a PDF first.', 'warning'); return; }
      const n = Number(page.value);
      if (!Number.isInteger(n) || n < 1 || n > doc.numPages) { status.set('Enter a valid page number first.', 'warning'); return; }
      const next = n + delta;
      if (next < 1 || next > doc.numPages) { status.set(`Already at ${delta < 0 ? 'the first' : 'the last'} page.`, 'info'); return; }
      page.value = String(next); cancelRender(); status.set(`Page ${next} of ${doc.numPages} selected. Render to preview.`, 'info');
    };
    const selectPreset = scope => {
      if (!doc || !file) { status.set('Choose a PDF first.', 'warning'); return; }
      cancelRender();
      try { const pages = pdfImagePresetPages(scope, doc.numPages); ranges.value = pages.join(', '); status.set(`${pages.length} page${pages.length === 1 ? '' : 's'} selected for ZIP. Prepare ZIP to render.`, 'info'); }
      catch(e) { ranges.value = ''; status.set(e.message, 'warning'); }
    };
    const run = async () => {
      if (!doc || !file) { status.set('Choose a PDF first.', 'warning'); return; }
      cancelRender(); const activeDoc = doc, selectedFile = file, token = revision, action = job;
      const n = Number(page.value); let options;
      if (!Number.isInteger(n) || n < 1 || n > activeDoc.numPages) { status.set('Choose a valid page and output settings.', 'error'); return; }
      try { options = readOptions(); } catch(e) { status.set(e.message,'error'); return; }
      const {scale:factor,format:type,quality:jpegQuality,color:colorMode,rotation:extraRotation} = options;
      let canvas;
      try {
        status.set(`Rendering page ${n} locally…`, 'info');
        const pdfPage = await activeDoc.getPage(n); if (token !== revision || action !== job) return;
        const view = pdfPage.getViewport({ scale: factor, rotation: ((pdfPage.rotate + extraRotation) % 360 + 360) % 360 }), width = Math.ceil(view.width), height = Math.ceil(view.height);
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width > 8192 || height > 8192 || width * height > 16000000) throw new Error('Page is too large at this resolution. Choose a lower resolution.');
        canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable in this browser.');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
        const task = pdfPage.render({ canvasContext: ctx, viewport: view, background: '#ffffff' }); rendering = task;
        await task.promise; if (token !== revision || action !== job) return;
        rendering = null; if (colorMode === 'gray') rasterGrayscale(ctx, width, height);
        const mime = type === 'png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, jpegQuality));
        if (token !== revision || action !== job) return;
        if (!blob || blob.type !== mime) throw new Error('The browser could not encode this image format.');
        const stem = selectedFile.name.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 70) || 'document';
        result = { kind: 'image', blob, name: `${stem}-page-${n}.${type === 'jpeg' ? 'jpg' : 'png'}` };
        imageUrl = URL.createObjectURL(blob); preview.replaceChildren(h('img', { class: 'img-preview', src: imageUrl, alt: `Rendered preview of PDF page ${n}` })); download.disabled = false;
        status.set(`Rendered page ${n}: ${width} × ${height} pixels, ${fmtBytes(blob.size)}. Download when ready.`, 'success');
      } catch (e) { if (token === revision && action === job) { clearResult(); status.set(e.message || 'Could not render this page.', 'error'); } }
      finally { if (canvas) { canvas.width = 0; canvas.height = 0; } }
    };
    const runZip = async () => {
      if (!doc || !file) { status.set('Choose a PDF first.', 'warning'); return; }
      cancelRender();
      const activeDoc = doc, selectedFile = file, token = revision, action = job;
      const current = () => token === revision && action === job;
      let pages;
      try {
        pages = parseRanges(ranges.value, activeDoc.numPages);
        if (pages.length > 20) throw new Error('Select at most 20 pages per ZIP.');
        const {scale:factor,format:type,quality:jpegQuality,color:colorMode,rotation:extraRotation} = readOptions();
        const { zipSync } = await import('../../vendor/fflate.js');
        if (!current()) return;
        const entries = {}, mime = type === 'png' ? 'image/png' : 'image/jpeg';
        const stem = selectedFile.name.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 70) || 'document';
        let total = 0;
        for (let i = 0; i < pages.length; i++) {
          const n = pages[i]; status.set(`Rendering page ${n} (${i + 1} of ${pages.length}) locally…`, 'info');
          const pdfPage = await activeDoc.getPage(n); if (!current()) return;
          const view = pdfPage.getViewport({ scale: factor, rotation: ((pdfPage.rotate + extraRotation) % 360 + 360) % 360 }), width = Math.ceil(view.width), height = Math.ceil(view.height);
          if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width > 8192 || height > 8192 || width * height > 16000000) throw new Error(`Page ${n} is too large at this resolution. Choose a lower resolution.`);
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
          try {
            const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas is unavailable in this browser.');
            const task = pdfPage.render({ canvasContext: ctx, viewport: view, background: '#ffffff' }); rendering = task;
            await task.promise; if (!current()) return;
            rendering = null; if (colorMode === 'gray') rasterGrayscale(ctx, width, height);
            const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, jpegQuality));
            if (!current()) return;
            if (!blob || blob.type !== mime) throw new Error(`Could not encode page ${n}.`);
            total += blob.size;
            if (total > 50 * 1024 * 1024) throw new Error('Encoded images exceed the 50 MiB ZIP limit. Select fewer pages or lower the resolution.');
            const bytes = new Uint8Array(await blob.arrayBuffer()); if (!current()) return;
            entries[`${stem}-page-${String(n).padStart(4, '0')}.${type === 'jpeg' ? 'jpg' : 'png'}`] = bytes;
          } finally { canvas.width = 0; canvas.height = 0; }
        }
        const bytes = zipSync(entries, { level: 0 }); if (!current()) return;
        result = { kind: 'zip', blob: new Blob([bytes], {type:'application/zip'}), name: `${stem}-pages.zip` };
        zipDownload.disabled = false;
        status.set(`Prepared ${pages.length} page${pages.length === 1 ? '' : 's'} in a ZIP (${fmtBytes(result.blob.size)}). Download when ready.`, 'success');
      } catch (e) { if (current()) { rendering = null; clearResult(); status.set(e.message || 'Could not prepare this ZIP.', 'error'); } }
    };
    format.addEventListener('change', () => { quality.disabled = format.value !== 'jpeg'; });
    [page, ranges, scale, format, quality, color, rotation].forEach(el => { el.addEventListener('input', () => { cancelRender(); status.set('Settings changed. Render again.', 'info'); }); el.addEventListener('change', () => { cancelRender(); status.set('Settings changed. Render again.', 'info'); }); });
    window.addEventListener('pagehide', reset);
    root.append(zone, info, h('div', { class: 'field-row' }, field({ label: 'Page number', control: page }), field({ label: 'Resolution', control: scale }), field({ label: 'Image format', control: format }), field({label:'JPEG quality (1–100)',control:quality,hint:'Only used for JPEG.'}), field({label:'Color mode',control:color}), field({label:'Extra clockwise rotation',control:rotation})),
      h('p',{class:'hint',text:'Rotation is added to each page’s existing PDF rotation. Grayscale is an approximate RGB luminance conversion on the rendered white background; it increases memory use. JPEG quality is a browser encoder hint; file size and visual quality vary.'}),
      actionsRow(btn({label:'Previous page',variant:'secondary',onClick:() => changePage(-1)}), btn({label:'Next page',variant:'secondary',onClick:() => changePage(1)}), btn({ label: 'Render page', icon: 'image', onClick: run }), download, btn({ label: 'Clear PDF', variant: 'ghost', onClick: () => { reset(); zone.clear(); status.set('PDF cleared.', 'info'); } })), field({ label: 'Pages for ZIP', hint: 'Up to 20 pages and 50 MiB of encoded images; e.g. 1-3, 7. Duplicates are included once.', control: ranges }),
      actionsRow(btn({label:'All pages',variant:'secondary',onClick:() => selectPreset('all')}), btn({label:'Odd pages',variant:'secondary',onClick:() => selectPreset('odd')}), btn({label:'Even pages',variant:'secondary',onClick:() => selectPreset('even')})),
      actionsRow(btn({ label: 'Prepare ZIP', icon: 'image', onClick: runZip }), zipDownload, btn({ label: 'Cancel rendering', variant: 'ghost', onClick: () => { cancelRender(); status.set('Rendering cancelled; any prepared output was cleared.', 'info'); } })), status, preview,
      privacyNote('Files are processed locally. Pages are rasterized on a white background; text is not selectable. Complex fonts, annotations or forms may render differently; review the image. Password-protected PDFs are not supported.'));
  },

  'pdf-organizer'(root) {
    let source = null, file = null, pages = [], previous = null, revision = 0, operation = 0;
    const remember = () => {previous = pages.map(p=>({...p})); revision++;};
    window.addEventListener('pagehide', () => { revision++; }, { once: true });
    const status = statusLine('Choose a PDF to begin.'), list = h('div', { class: 'file-list', role: 'region', 'aria-label': 'PDF pages' });
    const info = h('p', { class: 'hint' });
    const ranges = input({ type: 'text', placeholder: 'e.g. 1-3, 7' });
    const numbered = switchChip({ label: 'Add page numbers', checked: false });
    const startNumber = input({ type: 'number', min: 1, max: 999999, step: 1, value: '1' });
    const numberPosition = select({ options: [{v:'bottom-center',t:'Bottom centre'},{v:'bottom-left',t:'Bottom left'},{v:'bottom-right',t:'Bottom right'},{v:'top-center',t:'Top centre'},{v:'top-left',t:'Top left'},{v:'top-right',t:'Top right'}], value: 'bottom-center' });
    const numberSize = input({ type:'number', min:8, max:36, step:1, value:'12' });
    const numberColor = select({ options:[{v:'black',t:'Black'},{v:'white',t:'White'}], value:'black' });
    const skipFirst = switchChip({ label:'Leave first output page unnumbered', checked:false });
    const numberingChanged = () => { operation++; status.set('Numbering settings changed.', 'info'); };
    for (const el of [numbered, startNumber, numberPosition, numberSize, numberColor, skipFirst]) { el.addEventListener('input', numberingChanged); el.addEventListener('change', numberingChanged); }
    const render = () => {
      list.replaceChildren(...pages.map((p, i) => {
        const row = h('div', { class: 'file-row' },
          h('span', { class: 'fr-name', text: `Original page ${p.index + 1} · output position ${i + 1} · extra rotation ${p.rotation}°` }),
          h('span', { class: 'fr-actions' },
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Move page ${p.index + 1} up`, disabled: i === 0, onclick: () => { remember(); [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; render(); status.set(`Page ${p.index + 1} moved to position ${i}.`, 'info'); list.querySelector(`[aria-label="${i === 1 ? 'Move page ' + (p.index + 1) + ' down' : 'Move page ' + (p.index + 1) + ' up'}"]`)?.focus(); } }, '↑'),
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Move page ${p.index + 1} down`, disabled: i === pages.length - 1, onclick: () => { remember(); [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; render(); status.set(`Page ${p.index + 1} moved to position ${i + 2}.`, 'info'); list.querySelector(`[aria-label="${i === pages.length - 2 ? 'Move page ' + (p.index + 1) + ' up' : 'Move page ' + (p.index + 1) + ' down'}"]`)?.focus(); } }, '↓'),
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Rotate page ${p.index + 1} clockwise`, onclick: () => { remember(); p.rotation = (p.rotation + 90) % 360; render(); status.set(`Page ${p.index + 1}: extra rotation ${p.rotation} degrees.`, 'info'); list.querySelector(`[aria-label="Rotate page ${p.index + 1} clockwise"]`)?.focus(); } }, '↻'),
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Remove page ${p.index + 1}`, onclick: () => { remember(); pages.splice(i, 1); render(); status.set(`Removed page ${p.index + 1}.`, 'info'); const next = pages[Math.min(i, pages.length - 1)]; if (next) list.querySelector(`[aria-label="Remove page ${next.index + 1}"]`)?.focus(); } }, '✕')));
        return row;
      }));
      info.textContent = `${pages.length} page${pages.length === 1 ? '' : 's'} selected. Page numbers refer to the original PDF; no visual thumbnails are shown.`;
    };
    const reset = (record = true) => { if (!source) return; if(record) remember(); else {revision++; previous=null;} pages = Array.from({ length: source.getPageCount() }, (_, index) => ({ index, rotation: 0 })); render(); status.set('Original page order and extra rotations restored.', 'info'); };
    const undo = () => { if (!source || !previous) {status.set('No page edit to undo.', 'warning'); return;} revision++; pages=previous; previous=null; render(); status.set('Last page edit undone.', 'info'); };
    const rotateAll = (delta) => { if (!source || !pages.length) {status.set('Choose a PDF and keep at least one page first.', 'warning');return;} remember(); pages.forEach(p=>{p.rotation=(p.rotation+delta)%360;}); render(); status.set(`Rotated all ${pages.length} current pages ${delta===90?'clockwise':'counterclockwise'} by 90 degrees.`, 'info'); };
    const zone = makeZone(false, async ([chosen]) => {
      const token = ++revision; source = null; file = null; pages = []; previous = null; list.replaceChildren(); info.textContent = '';
      status.set(`Reading ${chosen.name} locally…`, 'info');
      try {
        const lib = await loadPdfLib(); const bytes = await readFile(chosen, 'buffer'); const doc = await lib.PDFDocument.load(bytes);
        if (token !== revision) return;
        if (doc.getPageCount() > 500) throw new Error('This organizer supports up to 500 pages to keep the page list responsive.');
        source = doc; file = chosen; reset(false); status.set(`Loaded ${chosen.name}. Reorder, rotate or remove pages, then export.`, 'success');
      } catch (e) { if (token === revision) status.set(/encrypt/i.test(String(e)) ? 'Password-protected PDFs cannot be processed. Remove protection first.' : `Could not open PDF: ${e.message}`, 'error'); }
    }, undefined, () => { revision++; source = null; file = null; pages = []; previous = null; list.replaceChildren(); info.textContent = ''; zone.clear(); status.set('Selection rejected. Choose a PDF within the 200 MB limit.', 'error'); });
    const keepRanges = (remove = false) => {
      if (!source) { status.set('Choose a PDF first.', 'warning'); return; }
      try {
        const wanted = new Set(parseRanges(ranges.value, source.getPageCount()));
        const matched = pages.filter(p=>wanted.has(p.index+1)).length;
        if (!matched) throw new Error('None of those original pages remain in the current list. Restore original pages first.');
        const kept = pages.filter(p => remove ? !wanted.has(p.index + 1) : wanted.has(p.index + 1));
        if (!kept.length) throw new Error('Keep at least one page; this selection would remove them all.');
        remember(); pages = kept; render();
        status.set(`${remove ? `Removed ${matched} selected` : `Kept ${pages.length} selected`} page${(remove?matched:pages.length) === 1 ? '' : 's'} in current order.`, 'success');
      } catch (e) { status.set(e.message, 'error'); }
    };
    const keepParity = (parity) => {
      if (!source) { status.set('Choose a PDF first.', 'warning'); return; }
      const kept = pages.filter(p => (p.index + 1) % 2 === parity);
      if (!kept.length) { status.set('No matching original pages remain. Restore original pages first.', 'warning'); return; }
      remember(); pages = kept; render();
      status.set(`Kept ${pages.length} ${parity ? 'odd' : 'even'} original page${pages.length === 1 ? '' : 's'} in current order.`, 'success');
    };
    const reverse = () => {
      if (!source || !pages.length) { status.set('Choose a PDF and keep at least one page first.', 'warning'); return; }
      remember(); pages.reverse(); render(); status.set('Current page order reversed.', 'info');
    };
    const run = async () => {
      if (!source || !file) { status.set('Choose a PDF first.', 'warning'); return; }
      if (!pages.length) { status.set('Keep at least one page, or restore the original.', 'warning'); return; }
      const doc = source, selected = pages.map(p => ({ ...p })), name = file.name, token = revision, action = ++operation;
      const settings = numbered.querySelector('input').checked ? { start: Number(startNumber.value), position: numberPosition.value, size: Number(numberSize.value), color: numberColor.value, skipFirst: skipFirst.querySelector('input').checked } : null;
      status.set('Creating your PDF locally…', 'info');
      try {
        const lib = await loadPdfLib(); const bytes = await organizePdf(lib, doc, selected, settings);
        if (token !== revision || action !== operation) return;
        const saved = downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `organized-${name.replace(/\.pdf$/i, '')}.pdf`);
        status.set(saved ? `Exported ${selected.length} pages — download started.` : 'Could not start the download in this browser.', saved ? 'success' : 'error');
      } catch (e) { if (token === revision && action === operation) status.set(e.message, 'error'); }
    };
    root.append(zone, info, field({ label: 'Original page selection', control: ranges, hint: 'Example: 1-3, 7. Keep or remove these original page numbers; remaining pages retain their order and extra rotations.' }), actionsRow(btn({ label: 'Apply page filter', variant: 'secondary', onClick: () => keepRanges(false) }), btn({label:'Remove selected pages',variant:'secondary',onClick:()=>keepRanges(true)}), btn({ label: 'Keep odd pages', variant: 'secondary', onClick: () => keepParity(1) }), btn({ label: 'Keep even pages', variant: 'secondary', onClick: () => keepParity(0) }), btn({ label: 'Reverse page order', variant: 'secondary', onClick: reverse })),
      actionsRow(btn({label:'Rotate all clockwise',variant:'secondary',onClick:()=>rotateAll(90)}),btn({label:'Rotate all counterclockwise',variant:'secondary',onClick:()=>rotateAll(270)}),btn({label:'Undo last page edit',variant:'secondary',onClick:undo})),
      h('p',{class:'hint',text:'Bulk rotation applies to the current list and adds to existing PDF page rotation. Undo restores only the last page edit, not numbering settings or previous exports.'}), list, numbered, field({ label: 'Starting page number', control: startNumber, hint: 'Numbers follow output order. Existing page content can be covered; review every exported page.' }), h('div', { class: 'field-row' }, field({ label:'Number position', control:numberPosition }), field({ label:'Number size (points)', control:numberSize }), field({ label:'Number color', control:numberColor })), skipFirst, h('p', { class:'hint', text:'Skipping leaves the first output page unnumbered; the starting number appears on the second output page. Choose a contrasting color.' }), actionsRow(btn({ label: 'Export organized PDF', icon: 'download', onClick: run }), btn({ label: 'Restore original pages', variant: 'secondary', icon: 'refresh', onClick: reset })), status,
      privacyNote('Your PDF is processed locally. Page copying may not preserve bookmarks, forms, attachments or digital signatures; inspect the output.'));
  },

  'pdf-rotate'(root) {
    const zone = makeZone(false, (files) => {
      file = files[0]; revision++; operation++; grid.replaceChildren();
      zone.classList.add('has-file');
      zone.replaceChildren(filePill(file), h('span', { class: 'hint', text: 'Click to choose a different file' }), zone.querySelector('input[type=file]'));
      pageCount = null;
      info.textContent = '';
      status.set(`Loaded ${file.name} (${fmtBytes(file.size)}). Click Inspect to read the page count.`, 'info');
    }, 'Choose a PDF or drop it here', () => {
      file = null; pageCount = null; revision++; operation++; grid.replaceChildren(); info.textContent = '';
      zone.replaceChildren(h('span', { class: 'dz-title', text: 'Choose a PDF or drop it here' }), zone.querySelector('input[type=file]'));
      zone.clear(); status.set('Selection rejected. Choose a PDF within the 200 MB limit.', 'error');
    });
    const angle = segControl({ options: [{ v: '90', t: '90° ↻' }, { v: '180', t: '180° ↕' }, { v: '270', t: '90° ↺' }], value: '90', ariaLabel: 'Rotation angle', onChange: () => settingsChanged() });
    const scope = segControl({ options: [{ v: 'all', t: 'All pages' }, { v: 'range', t: 'Page range' }, {v:'odd',t:'Odd pages'}, {v:'even',t:'Even pages'}], value: 'all', ariaLabel: 'Scope', onChange: () => settingsChanged() });
    const ranges = input({ type: 'text', class: 'input mono', placeholder: 'e.g. 1-3, 7' });
    const status = statusLine('Choose a PDF to begin.');
    const info = h('p', { class: 'hint' });
    const grid = statsGrid();
    let file = null, pageCount = null, revision = 0, operation = 0;
    window.addEventListener('pagehide', () => { revision++; operation++; }, { once: true });
    const settingsChanged = () => { operation++; grid.replaceChildren(); status.set('Settings changed. Start the action again.', 'info'); };
    ranges.addEventListener('input', settingsChanged);
    const inspect = async (token = ++operation) => {
      const chosen = file, version = revision;
      const current = () => version === revision && token === operation;
      if (!file) { status.set('Choose a PDF first.', 'warning'); return null; }
      try {
        const PDFLib = await loadPdfLib();
        const bytes = await readFile(chosen, 'buffer');
        const doc = await PDFLib.PDFDocument.load(bytes);
        if (!current()) return null;
        pageCount = doc.getPageCount();
        info.textContent = `“${chosen.name}” has ${pageCount} pages${doc.isEncrypted ? ' · ⚠ this document is encrypted' : ''}.`;
        return pageCount;
      } catch (e) {
        if (!current()) return null;
        status.set(/encrypt/i.test(String(e)) ? `“${chosen.name}” is password-protected and cannot be processed.` : `“${chosen.name}” could not be read as a PDF — it may be corrupted.`, 'error');
        return null;
      }
    };
    const run = async () => {
      if (!file) { status.set('Choose a PDF first.', 'warning'); return; }
      grid.replaceChildren();
      const chosen = file, version = revision, token = ++operation;
      const current = () => version === revision && token === operation;
      const selection = ranges.value;
      const rotation = Number(angle.getValue()), selectedScope = scope.getValue();
      status.set('Loading the PDF engine…', 'info');
      const count = pageCount ?? await inspect(token);
      if (count == null || !current()) return;
      try {
        const PDFLib = await loadPdfLib();
        const targets = pdfRotationTargets(selectedScope, count, selection);
        const bytes = await readFile(chosen, 'buffer');
        const doc = await PDFLib.PDFDocument.load(bytes);
        for (const pageNumber of targets) {
          const page = doc.getPage(pageNumber - 1);
          const current = page.getRotation().angle || 0;
          page.setRotation(PDFLib.degrees((current + rotation) % 360));
        }
        const outBytes = await doc.save();
        if (!current()) return;
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        if (!downloadBlob(blob, `rotated-${chosen.name.replace(/\.pdf$/i, '')}.pdf`)) throw new Error('Could not start the download in this browser.');
        grid.set([
          { label: 'Pages rotated', value: String(targets.length), kind: 'good' },
          { label: 'Angle', value: `${rotation}°` },
          { label: 'Output size', value: fmtBytes(blob.size) },
        ]);
        status.set(`Rotated ${targets.length} page${targets.length === 1 ? '' : 's'} by ${rotation}° — download started ✓`, 'success');
      } catch (e) { if (current()) { grid.replaceChildren(); status.set(e.message, 'error'); } }
    };
    root.append(zone, info,
      h('div', { class: 'field-row', style: 'margin-top:14px;align-items:end' },
        field({ label: 'Rotation', control: angle }),
        field({ label: 'Apply to', control: scope }),
        field({ label: 'Pages (if range)', control: ranges, hint: 'Only used in range mode. Odd/even scopes refer to original page numbers.' })),
      actionsRow(
        btn({ label: 'Inspect PDF', variant: 'secondary', icon: 'info', onClick: () => inspect() }),
        btn({ label: 'Rotate PDF', icon: 'refresh', onClick: run })),
      grid, status,
      privacyNote('Processed locally, never uploaded. Modifying a signed PDF invalidates its digital signature; inspect your output.'));
  },

  'pdf-merge'(root) {
    let revision = 0, operation = 0;
    window.addEventListener('pagehide', () => { revision++; operation++; }, { once: true });
    const listWrap = h('div', { class: 'file-list' });
    const status = statusLine('Add two or more PDFs. Use ↑/↓ to reorder.');
    const grid = statsGrid();
    const updateGrid = () => { revision++;
      const count=listWrap.children.length;
      mergeButton.disabled = count < 2;
      clearButton.disabled = count === 0;
      status.set(count < 2 ? 'Add at least two PDFs to merge.' : 'List updated. Start the action when ready.', 'info'); grid.set([
      { label: 'Files', value: String(listWrap.children.length) },
      { label: 'Total size', value: fmtBytes([...listWrap.children].reduce((s, row) => s + row.file.size, 0)) },
    ]); };
    const onFiles = (incoming) => {
      const existing = [...listWrap.children];
      const invalid = incoming.find(f => !/\.pdf$/i.test(f.name) && f.type !== 'application/pdf');
      const bytes = [...existing.map(row => row.file), ...incoming].reduce((sum, f) => sum + f.size, 0);
      if (invalid || existing.length + incoming.length > 20 || bytes > 200 * 1024 * 1024) {
        revision++; grid.replaceChildren();
        status.set(invalid ? `“${invalid.name}” is not a PDF. No files were added.` : 'Queue limit: at most 20 files and 200 MiB total. No files were added.', 'error'); return;
      }
      for (const f of incoming) {
        const row = pdfFilesRow(f, updateGrid);
        row.classList.add('pdf-merge-row');
        const pages = input({type:'text',placeholder:'All pages (e.g. 1-3, 5)', 'aria-label':`Pages for ${f.name}`});
        pages.addEventListener('input', updateGrid); row.pageRange = pages;
        row.append(h('div', {class:'merge-page-range'}, h('span',{text:'Pages (optional)'}), pages));
        listWrap.append(row);
      }
      updateGrid();
      const count = listWrap.children.length;
      status.set(count < 2 ? '1 PDF ready. Add another PDF to merge.' : `${count} PDFs ready. Reorder if needed, then Merge.`, 'info');
    };
    const zone = makeZone(true, onFiles, 'Choose PDF files or drop them here', () => { revision++; grid.replaceChildren(); zone.clear(); status.set('Selection rejected: each file must be within 200 MiB. Existing list was kept.', 'error'); });
    const run = async () => {
      grid.replaceChildren();
      const ordered = [...listWrap.querySelectorAll('.file-row')].map(row => ({file:row.file, range:row.pageRange.value}));
      const version = revision, token = ++operation;
      const current = () => version === revision && token === operation;
      if (ordered.length < 2) { status.set('Add at least two PDF files to merge.', 'warning'); return; }
      status.set(`Loading the PDF engine, then merging ${ordered.length} files…`, 'info');
      try {
        const PDFLib = await loadPdfLib();
        const out = await PDFLib.PDFDocument.create();
        let pages = 0;
        for (const item of ordered) {
          const f = item.file;
          if (!current()) return;
          const bytes = await readFile(f, 'buffer');
          if (!current()) return;
          let src;
          try { src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }); }
          catch (err) {
            if (/encrypt/i.test(String(err))) throw new Error(`“${f.name}” is password-protected. Remove the password first, then merge.`);
            throw new Error(`“${f.name}” could not be read as a PDF — the file may be corrupted.`);
          }
          if (!current()) return;
          let indices;
          try { indices = mergePageSelection(item.range, src.getPageCount(), 500 - pages); }
          catch (e) { throw new Error(`“${f.name}”: ${e.message}`); }
          const copied = await out.copyPages(src, indices);
          if (!current()) return;
          copied.forEach((p) => out.addPage(p));
          pages += copied.length;
        }
        if (!current()) return;
        status.set('Writing the merged PDF…', 'info');
        const outBytes = await out.save();
        if (!current()) return;
        if (outBytes.byteLength > 200 * 1024 * 1024) throw new Error('Merged output exceeds 200 MiB; choose fewer pages or smaller files.');
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        if (!downloadBlob(blob, 'merged.pdf')) throw new Error('Could not start the download in this browser.');
        grid.set([{ label: 'Pages merged', value: String(pages), kind: 'good' }, { label: 'Output size', value: fmtBytes(blob.size) }]);
        status.set(`Merged ${ordered.length} files into one PDF with ${pages} pages — download started ✓`, 'success');
      } catch (e) { if (current()) status.set(e.message, 'error'); }
    };
    const mergeButton = btn({ label: 'Merge PDFs', icon: 'layers', onClick: run, disabled:true });
    const clearButton = btn({ label:'Clear list',variant:'ghost',icon:'x',disabled:true,onClick:()=>{ listWrap.replaceChildren(); updateGrid(); status.set('Cleared. Add two or more PDFs to merge.'); }});
    root.append(zone, listWrap,
      h('p', {class:'hint', text:'Up to 20 PDFs, 200 MiB combined, 500 selected pages and 200 MiB output. Optional ranges select pages in ascending order; duplicates are included once per file. Leave blank for all pages. Processing may require substantial device memory.'}),
      actionsRow(mergeButton, clearButton),
      grid, status,
      privacyNote('Copied pages may not preserve forms, bookmarks, attachments or digital signatures; inspect your output.'));
  },

  'pdf-split'(root) {
    const zone = makeZone(false, (files) => {
      file = files[0]; revision++; operation++; grid.replaceChildren();
      zone.classList.add('has-file');
      zone.replaceChildren(filePill(file), h('span', { class: 'hint', text: 'Click to choose a different file' }), zone.querySelector('input[type=file]'));
      pageCount = null;
      info.textContent = '';
      status.set(`Loaded ${file.name} (${fmtBytes(file.size)}). Click Inspect to read the page count.`, 'info');
    }, 'Choose a PDF or drop it here', () => {
      file = null; pageCount = null; revision++; operation++; grid.replaceChildren(); info.textContent = '';
      zone.replaceChildren(h('span', { class: 'dz-title', text: 'Choose a PDF or drop it here' }), zone.querySelector('input[type=file]'));
      zone.clear(); status.set('Selection rejected. Choose a PDF within the 200 MB limit.', 'error');
    });
    const mode = segControl({ options: [{ v: 'extract', t: 'Extract pages into one PDF' }, { v: 'each', t: 'Each page (ZIP)' }, { v: 'groups', t: 'Equal groups (ZIP)' }, { v: 'custom', t: 'Custom groups (ZIP)' }], value: 'extract', ariaLabel: 'Split mode', onChange: () => settingsChanged() });
    const ranges = input({ type: 'text', class: 'input mono', placeholder: 'e.g. 1-3, 7, 11-13' });
    const customGroups = input({type:'text', class:'input mono', placeholder:'e.g. 1-3; 5, 7-8'});
    const groupSize = input({type:'number', min:1, max:100, step:1, value:'2'});
    const status = statusLine('Choose a PDF to begin.');
    const info = h('p', { class: 'hint' });
    const grid = statsGrid();
    let file = null, pageCount = null, revision = 0, operation = 0;
    window.addEventListener('pagehide', () => { revision++; operation++; }, { once: true });
    const settingsChanged = () => { operation++; grid.replaceChildren(); status.set('Settings changed. Start again; downloads already requested cannot be recalled.', 'info'); };
    ranges.addEventListener('input', settingsChanged); groupSize.addEventListener('input', settingsChanged); customGroups.addEventListener('input', settingsChanged);
    const inspect = async (token = ++operation) => {
      const chosen = file, version = revision;
      const current = () => version === revision && token === operation;
      if (!file) { status.set('Choose a PDF first.', 'warning'); return null; }
      try {
        const PDFLib = await loadPdfLib();
        const bytes = await readFile(chosen, 'buffer');
        const doc = await PDFLib.PDFDocument.load(bytes);
        if (!current()) return null;
        pageCount = doc.getPageCount();
        info.textContent = `“${chosen.name}” has ${pageCount} pages${doc.isEncrypted ? ' · ⚠ this document is encrypted' : ''}.`;
        return pageCount;
      } catch (e) {
        if (!current()) return null;
        status.set(/encrypt/i.test(String(e)) ? `“${chosen.name}” is password-protected and cannot be processed.` : `“${chosen.name}” could not be read as a PDF — it may be corrupted.`, 'error');
        return null;
      }
    };
    const run = async () => {
      if (!file) { status.set('Choose a PDF first.', 'warning'); return; }
      grid.replaceChildren();
      const chosen = file, version = revision, token = ++operation;
      const current = () => version === revision && token === operation;
      const selection = ranges.value, pagesPerFile = Number(groupSize.value), custom = customGroups.value;
      const selectedMode = mode.getValue();
      status.set('Loading the PDF engine…', 'info');
      const count = pageCount ?? await inspect(token);
      if (count == null || !current()) return;
      try {
        const PDFLib = await loadPdfLib();
        if (selectedMode === 'extract') {
          const pages = parseRanges(selection, count);
          const bytes = await readFile(chosen, 'buffer');
          const src = await PDFLib.PDFDocument.load(bytes);
          const out = await PDFLib.PDFDocument.create();
          const copied = await out.copyPages(src, pages.map((p) => p - 1));
          copied.forEach((p) => out.addPage(p));
          const outBytes = await out.save();
          if (!current()) return;
          const blob = new Blob([outBytes], { type: 'application/pdf' });
          if (!downloadBlob(blob, `extract-${baseName(chosen.name)}.pdf`)) throw new Error('Could not start the download in this browser.');
          grid.set([{ label: 'Pages extracted', value: String(pages.length), kind: 'good' }, { label: 'Output size', value: fmtBytes(blob.size) }]);
          status.set(`Extracted ${pages.length} pages — download started ✓`, 'success');
        } else {
          const groups = selectedPdfGroups(selectedMode, count, selection, pagesPerFile, custom);
          const { zipSync } = await import('../../vendor/fflate.js'); if (!current()) return;
          const bytes = await readFile(chosen, 'buffer'); if (!current()) return;
          const src = await PDFLib.PDFDocument.load(bytes); if (!current()) return;
          const entries = {}; let total = 0;
          for (const [index, pages] of groups.entries()) {
            if (!current()) return;
            const first = pages[0], last = pages[pages.length - 1];
            status.set(`Preparing PDF ${index + 1} of ${groups.length} locally…`, 'info');
            const out = await PDFLib.PDFDocument.create();
            const copied = await out.copyPages(src, pages.map(p => p - 1));
            copied.forEach(page => out.addPage(page));
            const output = await out.save(); if (!current()) return;
            total += output.length;
            if (total > 100 * 1024 * 1024) throw new Error('Generated PDFs exceed the 100 MiB ZIP content limit. Use Extract pages for smaller selections.');
            const contiguous = pages.every((p, i) => p === first + i);
            const name = selectedMode === 'custom' || !contiguous ? `part-${String(index + 1).padStart(3, '0')}.pdf` : first === last ? `page-${String(first).padStart(3, '0')}.pdf` : `pages-${String(first).padStart(3, '0')}-${String(last).padStart(3, '0')}.pdf`;
            entries[name] = output;
          }
          const zip = zipSync(entries, {level:0}); if (!current()) return;
          const blob = new Blob([zip], {type:'application/zip'});
          if (!downloadBlob(blob, 'split-pdf-pages.zip')) throw new Error('Could not start the ZIP download in this browser.');
          grid.set([{label:'PDF files', value:String(groups.length), kind:'good'}, {label:'Page copies', value:String(groups.reduce((sum, pages) => sum + pages.length, 0))}, {label:'ZIP size', value:fmtBytes(blob.size)}]);
          status.set(`Prepared ${groups.length} PDF file${groups.length === 1 ? '' : 's'} in one ZIP. Download requested; inspect the files.`, 'success');
        }
      } catch (e) { if (current()) { grid.replaceChildren(); status.set(e.message, 'error'); } }
    };
    function baseName(n) { return String(n).replace(/\.pdf$/i, ''); }
    root.append(zone, info,
      h('div', { class: 'field-row', style: 'margin-top:14px;align-items:end' },
        field({ label: 'Mode', control: mode }),
        field({ label: 'Pages to extract', control: ranges, hint: 'Required for Extract; optional for Each page or Equal groups (blank means all). Not used for Custom groups.' }),
        field({ label: 'Pages per file', control: groupSize, hint: 'Only used for equal groups; whole number from 1 to 100.' }),
        field({ label: 'Custom page groups', control: customGroups, hint: 'Custom groups only. Separate groups with semicolons, e.g. 1-3; 5, 7-8.' })),
      actionsRow(
        btn({ label: 'Inspect PDF', variant: 'secondary', icon: 'info', onClick: () => inspect() }),
        btn({ label: 'Split PDF', icon: 'scissors', onClick: run })),
      grid, status,
      h('p', {class:'hint', text:'ZIP modes allow up to 100 page copies and 100 MiB of generated PDF data. Custom groups can overlap; each page copy counts. Pages within each group are deduplicated and sorted. Review every output file.'}),
      privacyNote('Processed locally, never uploaded. Copied pages may not preserve forms, bookmarks, attachments or digital signatures; inspect your output.'));
  },

  'image-to-pdf'(root) {
    let revision = 0, operation = 0;
    window.addEventListener('pagehide', () => { revision++; operation++; }, { once: true });
    const listWrap = h('div', { class: 'file-list' });
    const status = statusLine('Add one or more images — each becomes a page. Use ↑/↓ to reorder.');
    const grid = statsGrid();
    const pageSize = segControl({ options: [{ v: 'a4', t: 'A4 (fit)' }, { v: 'letter', t: 'Letter (fit)' }, { v: 'original', t: 'Image size' }], value: 'a4', ariaLabel: 'Page size', onChange: () => { refreshLayout(); operation++; grid.replaceChildren(); status.set('Page size changed. Start conversion again.', 'info'); } });
    const orientation = select({options:[{v:'auto',t:'Auto (match image)'},{v:'portrait',t:'Portrait'},{v:'landscape',t:'Landscape'}],value:'auto'});
    const margin = input({type:'number',min:0,max:144,step:1,value:'36'});
    const normalize = switchChip({label:'Apply browser image orientation',checked:false});
    const refreshLayout = () => { const ignored = pageSize.getValue() === 'original'; orientation.disabled = ignored; margin.disabled = ignored; };
    const settingsChanged = () => { operation++; grid.replaceChildren(); status.set('Layout changed. Start conversion again.', 'info'); };
    orientation.addEventListener('change', settingsChanged); margin.addEventListener('input', settingsChanged); normalize.addEventListener('change', settingsChanged); refreshLayout();
    const zone = dropzone({
      accept: 'image/*', multiple: true, title: 'Choose images or drop them here',
      sub: 'JPG, PNG, WebP, GIF… — converted locally, never uploaded',
      onReject: () => { revision++; grid.replaceChildren(); zone.clear(); status.set('Selection rejected: each file must be within 200 MB. Existing list was kept; start again.', 'error'); },
      onFiles: (incoming) => {
        zone.querySelector('input[type=file]').value = '';
        const existing = [...listWrap.children].map(row => row.file);
        const invalid = incoming.find(f => !f.type.startsWith('image/'));
        const total = [...existing,...incoming].reduce((sum,f)=>sum+f.size,0);
        if (invalid || incoming.some(f=>f.size > 20*1024*1024) || existing.length + incoming.length > 20 || total > 100*1024*1024) {
          revision++; grid.replaceChildren();
          status.set(invalid ? `“${invalid.name}” is not an image. No files were added.` : 'Limit: 20 images, 20 MiB each and 100 MiB combined. No files were added.', 'error'); return;
        }
        for (const f of incoming) listWrap.append(pdfFilesRow(f, updateGrid));
        updateGrid();
        const count = listWrap.children.length;
        if (count) status.set(`${count} image${count === 1 ? '' : 's'} ready. Reorder if needed, then Convert.`, 'info');
      },
    });
    const updateGrid = () => { revision++; status.set('List updated. Start the action when ready.', 'info'); grid.set([
      { label: 'Images', value: String(listWrap.children.length) },
      { label: 'Total size', value: fmtBytes([...listWrap.children].reduce((s, row) => s + row.file.size, 0)) },
    ]); };
    async function embedImage(pdf, file, normalizeImage) {
      const buf = await readFile(file, 'buffer');
      preflightPngDimensions(buf);
      const isJpg = /jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name);
      const isPng = /png/i.test(file.type) || /\.png$/i.test(file.name);
      if (!normalizeImage && isJpg) { try { return await pdf.embedJpg(buf); } catch { /* fall through to canvas */ } }
      if (!normalizeImage && isPng) { try { return await pdf.embedPng(buf); } catch { /* fall through to canvas */ } }
      let bmp;
      try {
        bmp = await createImageBitmap(file);
        if (!(bmp.width > 0 && bmp.height > 0) || bmp.width * bmp.height > 40000000 || bmp.width > 16384 || bmp.height > 16384) throw new Error('Decoded image exceeds 40 million pixels, 16,384 pixels per side, or has invalid dimensions.');
        const canvas = document.createElement('canvas'); canvas.width = bmp.width; canvas.height = bmp.height;
        const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Could not create an image canvas.');
        ctx.drawImage(bmp, 0, 0);
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        if (!blob || blob.type !== 'image/png') throw new Error(`“${file.name}” could not be converted to PNG by this browser.`);
        return await pdf.embedPng(await blob.arrayBuffer());
      } finally { bmp?.close?.(); }
    }
    const run = async () => {
      grid.replaceChildren();
      const ordered = [...listWrap.querySelectorAll('.file-row')].map((r) => r.file);
      const version = revision, token = ++operation;
      const current = () => version === revision && token === operation;
      if (!ordered.length) { status.set('Add at least one image first.', 'warning'); return; }
      const chosenSize = pageSize.getValue(), chosenOrientation = chosenSize === 'original' ? 'auto' : orientation.value, chosenMargin = chosenSize === 'original' ? 0 : margin.value === '' ? NaN : Number(margin.value), normalizeImage = normalize.querySelector('input').checked;
      try { imagePdfLayout(1,1,chosenSize,chosenOrientation,chosenMargin); } catch(e) { status.set(e.message,'error'); return; }
      status.set(`Loading the PDF engine, then converting ${ordered.length} image${ordered.length === 1 ? '' : 's'}…`, 'info');
      try {
        const PDFLib = await loadPdfLib();
        const pdf = await PDFLib.PDFDocument.create();
        for (const f of ordered) {
          if (!current()) return;
          let img;
          try { img = await embedImage(pdf, f, normalizeImage); } catch(e) { throw new Error(`“${f.name}”: ${e.message || 'Image could not be decoded.'}`); }
          if (!current()) return;
          let layout; try { layout = imagePdfLayout(img.width,img.height,chosenSize,chosenOrientation,chosenMargin); }
          catch(e) { throw new Error(`“${f.name}”: ${e.message}`); }
          const page = pdf.addPage([layout.width,layout.height]);
          page.drawImage(img, layout.rect);
        }
        if (!current()) return;
        const outBytes = await pdf.save();
        if (!current()) return;
        if (outBytes.byteLength > 100*1024*1024) throw new Error('PDF output exceeds 100 MiB. Use fewer or smaller images.');
        const blob = new Blob([outBytes], { type: 'application/pdf' });
        if (!downloadBlob(blob, ordered.length === 1 ? `${ordered[0].name.replace(/\.[^.]+$/, '')}.pdf` : 'images.pdf')) throw new Error('Could not start the download in this browser.');
        grid.set([{ label: 'Pages created', value: String(ordered.length), kind: 'good' }, { label: 'PDF size', value: fmtBytes(blob.size) }]);
        status.set(`Converted ${ordered.length} image${ordered.length === 1 ? '' : 's'} into a PDF — download started ✓`, 'success');
      } catch (e) { if (current()) status.set(e.message, 'error'); }
    };
    root.append(zone, listWrap,
      h('div', { class: 'field-row', style: 'margin-top:14px;align-items:end' },
        field({ label: 'Page size', control: pageSize }),
        field({label:'Page orientation',control:orientation}), field({label:'Margin (points)',control:margin,hint:'0–144 points; A4/Letter only.'})),
      h('div', {class:'switch-row'}, normalize),
      h('p',{class:'hint',text:'Apply browser image orientation decodes each image to a still PNG; this may increase PDF size, discard metadata, alter colors and use more memory. Browser support and orientation handling vary; inspect the PDF.'}),
      h('p',{class:'hint',text:'Limit: 20 images, 20 MiB each, 100 MiB combined, 40 million pixels per image and 100 MiB output. Image-size mode uses 1 pixel = 1 PDF point (max 14,400 points per side), ignoring orientation and margin. Canvas-decoded images are additionally limited to 16,384 pixels per side. Animated images use one frame. Direct JPEG embedding may ignore EXIF orientation; enable browser orientation or rotate images before conversion. Device memory can impose lower limits.'}),
      actionsRow(
        btn({ label: 'Convert to PDF', icon: 'file-text', onClick: run }),
        btn({ label: 'Clear list', variant: 'ghost', icon: 'x', onClick: () => { listWrap.replaceChildren(); updateGrid(); status.set('Cleared.'); } })),
      grid, status,
      privacyNote('Images are converted locally in your browser with pdf-lib — they are never uploaded.'));
  },

  'pdf-compress'(root) {
    let chosen = null;
    let revision = 0;
    let operation = 0;
    let outputBlob = null;
    let outputName = 'compressed.pdf';
    window.addEventListener('pagehide', () => { revision++; operation++; outputBlob = null; }, { once: true });

    const info = h('div', { style: 'margin-top:12px' });
    const mode = segControl({
      ariaLabel: 'Compression mode',
      options: [
        { v: 'structure', t: 'Structure optimize (keeps text)' },
        { v: 'raster', t: 'Visual raster (scanned PDFs)' },
      ],
      value: 'structure',
      onChange: () => { syncControls(); invalidate('Mode changed. Click Compress PDF again.'); },
    });
    const dpiSel = select({
      ariaLabel: 'Raster DPI',
      options: [
        { v: '100', t: '100 DPI (smallest file)' },
        { v: '144', t: '144 DPI (balanced — recommended)' },
        { v: '200', t: '200 DPI (sharper scans)' },
      ],
      value: '144',
    });
    const qualityRange = input({ type: 'range', min: '45', max: '90', step: '5', value: '72', 'aria-label': 'JPEG quality' });
    const qualityLabel = h('span', { class: 'hint', text: '72%' });
    const stripMeta = switchChip({ label: 'Clear PDF title/author metadata', checked: true });
    const rasterFields = h('div', { class: 'field-row', style: 'margin-top:12px;align-items:end' },
      field({ label: 'Render resolution', control: dpiSel, hint: 'Lower DPI produces smaller files for image-heavy scans.' }),
      field({ label: 'JPEG quality', control: h('div', { style: 'display:flex;align-items:center;gap:10px' }, qualityRange, qualityLabel), hint: 'Applies only in Visual raster mode (up to 40 pages).' })
    );
    const grid = statsGrid();
    const status = statusLine('Choose a PDF to optimize locally in your browser. Structure mode preserves crisp text; Visual raster mode shrinks large scanned PDFs.');
    const dlBtn = btn({
      label: 'Download compressed PDF',
      variant: 'secondary',
      icon: 'download',
      onClick: () => {
        if (!outputBlob) { status.set('Run Compress PDF first.', 'warning'); return; }
        if (!downloadBlob(outputBlob, outputName)) status.set('Could not start download in this browser.', 'error');
      },
    });
    dlBtn.disabled = true;

    const invalidate = (msg) => {
      operation++;
      outputBlob = null;
      dlBtn.disabled = true;
      grid.replaceChildren();
      if (msg) status.set(msg, 'info');
    };

    const syncControls = () => {
      rasterFields.hidden = mode.getValue() !== 'raster';
    };
    syncControls();

    qualityRange.addEventListener('input', () => {
      qualityLabel.textContent = `${qualityRange.value}%`;
      invalidate('Quality changed. Click Compress PDF again.');
    });
    dpiSel.addEventListener('change', () => invalidate('Resolution changed. Click Compress PDF again.'));
    stripMeta.querySelector('input').addEventListener('change', () => invalidate('Metadata option changed. Click Compress PDF again.'));

    const zone = dropzone({
      accept: 'application/pdf,.pdf',
      multiple: false,
      title: 'Choose a PDF or drop it here',
      sub: 'Processed locally — files stay on your device (max 100 MB)',
      onReject: () => {
        revision++;
        chosen = null;
        info.replaceChildren();
        invalidate('Selection rejected: file must be a PDF up to 100 MB.');
      },
      onFiles: ([file]) => {
        if (!file) return;
        if (file.size > 100 * 1024 * 1024) {
          status.set('Choose a PDF no larger than 100 MB.', 'error');
          return;
        }
        revision++;
        chosen = file;
        outputName = `${String(file.name).replace(/\.pdf$/i, '')}-compressed.pdf`;
        info.replaceChildren(filePill(file, () => {
          revision++;
          chosen = null;
          info.replaceChildren();
          invalidate('File removed.');
        }));
        invalidate(`Loaded ${file.name} (${fmtBytes(file.size)}). Choose a mode and click Compress PDF.`);
      },
    });

    const run = async () => {
      if (!chosen) { status.set('Choose a PDF file first.', 'warning'); return; }
      const ver = revision, tok = ++operation;
      const current = () => ver === revision && tok === operation;
      outputBlob = null;
      dlBtn.disabled = true;
      grid.replaceChildren();
      const selectedMode = mode.getValue();
      const clearMeta = stripMeta.querySelector('input').checked;
      status.set('Loading PDF engine locally…', 'info');

      try {
        const bytes = await readFile(chosen, 'buffer');
        if (!current()) return;
        const PDFLib = await loadPdfLib();
        if (!current()) return;

        let outBytes;
        let pageCount = 0;

        if (selectedMode === 'structure') {
          status.set('Rebuilding PDF object streams locally…', 'info');
          const src = await PDFLib.PDFDocument.load(bytes);
          if (!current()) return;
          pageCount = src.getPageCount();
          if (pageCount < 1 || pageCount > 1000) throw new Error('PDF must contain between 1 and 1,000 pages.');
          const out = await PDFLib.PDFDocument.create();
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
          if (clearMeta) {
            out.setTitle(''); out.setAuthor(''); out.setSubject(''); out.setKeywords([]); out.setCreator(''); out.setProducer('');
          }
          outBytes = await out.save({ useObjectStreams: true, addDefaultPage: false });
        } else {
          status.set('Loading local PDF renderer for visual compression…', 'info');
          const pdfjs = await import('/assets/vendor/pdfjs.min.mjs');
          if (!current()) return;
          pdfjs.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs.worker.min.mjs';
          const loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes), disableFontFace: false, useSystemFonts: true });
          const doc = await loadingTask.promise;
          try {
            if (!current()) return;
            pageCount = doc.numPages;
            if (pageCount < 1 || pageCount > 40) throw new Error('Visual raster compression supports up to 40 pages to keep browser memory safe. Use Structure optimize for longer PDFs.');
            const dpi = Number(dpiSel.value) || 144;
            const scale = dpi / 72;
            const quality = Math.min(0.92, Math.max(0.4, Number(qualityRange.value) / 100));
            const out = await PDFLib.PDFDocument.create();
            for (let p = 1; p <= pageCount; p++) {
              if (!current()) return;
              status.set(`Compressing page ${p} of ${pageCount} at ${dpi} DPI…`, 'info');
              const page = await doc.getPage(p);
              try {
                const baseVp = page.getViewport({ scale: 1 });
                const renderVp = page.getViewport({ scale });
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(renderVp.width));
                canvas.height = Math.max(1, Math.round(renderVp.height));
                const ctx = canvas.getContext('2d');
                if (!ctx) throw new Error('Could not initialize canvas context.');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                await page.render({ canvasContext: ctx, viewport: renderVp }).promise;
                const jpgBlob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
                if (!jpgBlob) throw new Error(`Could not encode page ${p} as JPEG.`);
                const jpgImg = await out.embedJpg(await jpgBlob.arrayBuffer());
                const pdfPage = out.addPage([baseVp.width, baseVp.height]);
                pdfPage.drawImage(jpgImg, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
              } finally {
                page.cleanup();
              }
            }
            outBytes = await out.save({ useObjectStreams: true, addDefaultPage: false });
          } finally {
            await doc.destroy().catch(() => {});
          }
        }

        if (!current()) return;
        const stats = pdfCompressionStats(chosen.size, outBytes.byteLength);
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });
        dlBtn.disabled = false;
        grid.set([
          { label: 'Original size', value: fmtBytes(stats.originalBytes) },
          { label: 'Compressed size', value: fmtBytes(stats.outputBytes), kind: stats.savedBytes > 0 ? 'good' : 'warn' },
          { label: stats.savedBytes >= 0 ? 'Size reduced' : 'Size delta', value: stats.savedBytes >= 0 ? `${stats.savedPercent.toFixed(1)}% (${fmtBytes(stats.savedBytes)})` : `+${fmtBytes(Math.abs(stats.savedBytes))}`, kind: stats.savedBytes > 0 ? 'good' : 'warn' },
          { label: 'Pages', value: String(pageCount) },
        ]);
        if (stats.savedBytes > 0) {
          status.set(`Reduced by ${stats.savedPercent.toFixed(1)}% (${fmtBytes(stats.savedBytes)} saved). Inspect the compressed PDF before replacing your original.`, 'success');
        } else {
          status.set('This PDF is already tightly compressed — the rebuilt file is not smaller. Try Visual raster mode for scanned PDFs, or keep your original file.', 'warning');
        }
      } catch (e) {
        if (current()) {
          outputBlob = null;
          dlBtn.disabled = true;
          grid.replaceChildren();
          status.set(e.message || 'Could not compress this PDF. Encrypted PDFs are not supported.', 'error');
        }
      }
    };

    root.append(
      zone,
      info,
      h('div', { style: 'margin-top:14px' }, field({ label: 'Compression mode', control: mode })),
      rasterFields,
      h('div', { class: 'switch-row', style: 'margin:10px 0 14px' }, stripMeta),
      actionsRow(
        btn({ label: 'Compress PDF', icon: 'minimize', onClick: run }),
        dlBtn
      ),
      grid,
      status,
      h('p', { class: 'hint', text: 'Structure optimize preserves selectable text and vectors, though already-optimized PDFs may see little reduction. Visual raster mode shrinks large scanned PDFs but converts pages into JPEG images (text will no longer be selectable). Forms, bookmarks and digital signatures are not preserved.' }),
      privacyNote('Compressed locally in your browser using pdf-lib and pdf.js — your document is never uploaded.')
    );
  },

  'invoice-generator'(root) {
    const dateOnly = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const now = new Date();
    const today = dateOnly(now);
    const due = new Date(now); due.setDate(due.getDate() + 14);
    const dueDefault = dateOnly(due);

    const currency = select({
      ariaLabel: 'Currency',
      options: [
        { v: '$', t: 'USD ($)' },
        { v: '€', t: 'EUR (€)' },
        { v: '£', t: 'GBP (£)' },
        { v: '₹', t: 'INR (₹)' },
        { v: 'C$', t: 'CAD (C$)' },
        { v: 'A$', t: 'AUD (A$)' },
      ],
      value: '$',
    });
    const invNum = input({ type: 'text', value: '', maxlength: 80, placeholder: 'e.g. INV-1001' });
    const issueDate = input({ type: 'date', value: today });
    const dueDate = input({ type: 'date', value: dueDefault });
    const fromName = input({ type: 'text', value: '', maxlength: 200, placeholder: 'Your business or name' });
    const fromDetails = textarea({ rows: 3, mono: false, value: '', maxlength: 2000, placeholder: 'Address, email, tax ID…' });
    const toName = input({ type: 'text', value: '', maxlength: 200, placeholder: 'Client business or name' });
    const toDetails = textarea({ rows: 3, mono: false, value: '', maxlength: 2000, placeholder: 'Client address & email…' });
    const taxRate = input({ type: 'number', min: '0', max: '100', step: 'any', value: '0' });
    const discountRate = input({ type: 'number', min: '0', max: '100', step: 'any', value: '0' });
    const notes = textarea({ rows: 2, mono: false, value: '', maxlength: 2000, placeholder: 'Payment instructions or thank-you note…' });

    const itemsWrap = h('div', { class: 'invoice-items-list' });
    const previewSheet = h('div', { class: 'invoice-preview-sheet', role: 'region', 'aria-label': 'Live invoice preview' });
    const status = statusLine('Enter your own invoice details and line items. The preview updates locally; complete all required fields before exporting.');

    const stateItems = [{ description: '', qty: 1, unitPrice: '' }];
    let invoiceRevision = 0;

    const fmtCur = (n) => `${currency.value}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const collectData = () => ({
      currency: currency.value,
      invoiceNumber: invNum.value.trim(),
      issueDate: issueDate.value,
      dueDate: dueDate.value,
      fromName: fromName.value.trim(),
      fromDetails: fromDetails.value.trim(),
      toName: toName.value.trim(),
      toDetails: toDetails.value.trim(),
      taxPercent: Number(taxRate.value),
      discountPercent: Number(discountRate.value),
      notes: notes.value.trim(),
      items: stateItems.map((it) => ({
        description: String(it.description || '').trim(),
        qty: Number(it.qty),
        unitPrice: Number(it.unitPrice),
      })),
    });

    const renderPreview = () => {
      invoiceRevision++;
      try {
        const data = collectData();
        const calc = calculateInvoice(data);
        previewSheet.replaceChildren(
          h('div', { class: 'inv-header' },
            h('div', {},
              h('div', { class: 'inv-brand', text: data.fromName || 'Your business (required)' }),
              h('pre', { class: 'inv-addr', text: data.fromDetails })),
            h('div', { class: 'inv-meta' },
              h('div', { class: 'inv-title', text: 'INVOICE' }),
              h('div', { class: 'inv-meta-row', text: `# ${data.invoiceNumber}` }),
              h('div', { class: 'inv-meta-row', text: `Issued: ${data.issueDate}` }),
              h('div', { class: 'inv-meta-row', text: `Due: ${data.dueDate}` }))),
          h('div', { class: 'inv-billto' },
            h('div', { class: 'inv-label', text: 'Bill to' }),
            h('strong', { text: data.toName || 'Client name (required)' }),
            h('pre', { class: 'inv-addr', text: data.toDetails })),
          h('table', { class: 'inv-table' },
            h('thead', {},
              h('tr', {},
                h('th', { text: 'Description' }),
                h('th', { class: 'num', text: 'Qty' }),
                h('th', { class: 'num', text: 'Rate' }),
                h('th', { class: 'num', text: 'Amount' }))),
            h('tbody', {},
              ...calc.lines.map((line) => h('tr', {},
                h('td', { text: line.description || '—' }),
                h('td', { class: 'num', text: String(line.qty) }),
                h('td', { class: 'num', text: fmtCur(line.unitPrice) }),
                h('td', { class: 'num', text: fmtCur(line.lineTotal) }))))),
          h('div', { class: 'inv-totals' },
            h('div', { class: 'inv-total-row' }, h('span', { text: 'Subtotal' }), h('span', { text: fmtCur(calc.subtotal) })),
            ...(calc.discountAmount > 0 ? [h('div', { class: 'inv-total-row' }, h('span', { text: `Discount (${data.discountPercent}%)` }), h('span', { text: `-${fmtCur(calc.discountAmount)}` }))] : []),
            ...(calc.taxAmount > 0 ? [h('div', { class: 'inv-total-row' }, h('span', { text: `Tax (${data.taxPercent}%)` }), h('span', { text: fmtCur(calc.taxAmount) }))] : []),
            h('div', { class: 'inv-total-row inv-grand' }, h('span', { text: 'Total due' }), h('span', { text: fmtCur(calc.total) }))),
          ...(data.notes ? [h('div', { class: 'inv-notes' }, h('div', { class: 'inv-label', text: 'Notes' }), h('p', { text: data.notes }))] : [])
        );
        status.set('Draft preview — complete your invoice details before downloading.', 'info');
      } catch (e) {
        previewSheet.replaceChildren(h('p', { class: 'hint', text: 'Correct the invalid invoice values to see the preview.' }));
        status.set(e.message, 'error');
      }
    };

    const renderItemsEditor = () => {
      itemsWrap.replaceChildren(
        ...stateItems.map((item, idx) => {
          const descIn = input({ type: 'text', value: item.description, maxlength: 1000, placeholder: 'Service or product description', 'aria-label': `Item ${idx + 1} description` });
          const qtyIn = input({ type: 'number', min: '0', step: 'any', value: String(item.qty), 'aria-label': `Item ${idx + 1} quantity` });
          const priceIn = input({ type: 'number', min: '0', step: '0.01', value: String(item.unitPrice), 'aria-label': `Item ${idx + 1} unit price` });
          descIn.addEventListener('input', () => { item.description = descIn.value; renderPreview(); });
          qtyIn.addEventListener('input', () => { item.qty = qtyIn.value; renderPreview(); });
          priceIn.addEventListener('input', () => { item.unitPrice = priceIn.value; renderPreview(); });
          const remBtn = btn({
            label: 'Remove',
            variant: 'ghost',
            small: true,
            onClick: () => {
              if (stateItems.length <= 1) { status.set('An invoice needs at least one line item.', 'warning'); return; }
              stateItems.splice(idx, 1);
              renderItemsEditor();
              renderPreview();
            },
          });
          return h('div', { class: 'invoice-item-row' }, descIn, qtyIn, priceIn, remBtn);
        })
      );
    };

    const buildPdf = async () => {
      const revision = invoiceRevision;
      try {
        const data = collectData();
        if (!data.invoiceNumber || !data.fromName || !data.toName || !data.issueDate || !data.dueDate) throw new Error('Enter invoice number, sender, client, issue date and due date.');
        if (data.dueDate < data.issueDate) throw new Error('Due date cannot be earlier than issue date.');
        if (stateItems.some(item => !String(item.description).trim() || String(item.qty).trim() === '' || Number(item.qty) <= 0 || String(item.unitPrice).trim() === '')) throw new Error('Enter a description, positive quantity and unit price for every line item.');
        if(data.items.some(it=>Math.abs(it.unitPrice*100-Math.round(it.unitPrice*100))>1e-6))throw new Error('Use unit prices with at most two decimal places.');
        const calc = calculateInvoice(data);
        status.set('Generating PDF invoice locally…', 'info');
        const PDFLib = await loadPdfLib();
        const pdf = await PDFLib.PDFDocument.create();
        const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
        const bold = await pdf.embedFont(PDFLib.StandardFonts.HelveticaBold);
        const { rgb } = PDFLib;
        const pdfCur = n => `${data.currency === '₹' ? 'INR ' : data.currency}${n.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        const W = 595.28, H = 841.89, margin = 48, right = W - margin;
        const ink = rgb(0.09, 0.09, 0.12), muted = rgb(0.34, 0.36, 0.42), accent = rgb(0.31, 0.27, 0.9);
        let page, y;
        const draw = (text, x, lineY, size = 10, face = font, color = ink) => page.drawText(pdfLatinText(text), {x, y: lineY, size, font: face, color});
        const rightAlign = (text, x, lineY, size = 10, face = font, color = ink) => {
          const safe = pdfLatinText(text);
          draw(safe, x - face.widthOfTextAtSize(safe,size), lineY, size, face, color);
        };
        const newPage = () => {
          page = pdf.addPage([W,H]); y = H - margin;
          draw('INVOICE', margin, y, 19, bold, accent); y -= 24;
          for (const line of pdfWidthLines(`Invoice #${data.invoiceNumber}`, font, 10, right - margin)) {
            draw(line, margin, y, 10, font, muted); y -= 14;
          }
          y -= 8;
        };
        const ensure = needed => { if (y - needed < margin) newPage(); };
        const textLines = (text, x, width, size = 10, face = font, color = ink) => {
          for (const line of String(text).split(/\r?\n/).flatMap(line => pdfWidthLines(line, face, size, width))) {
            ensure(size+5); draw(line,x,y,size,face,color); y -= size + 5;
          }
        };
        const tableHeader = () => {
          ensure(46);
          page.drawRectangle({x:margin,y:y-6,width:right-margin,height:21,color:rgb(0.95,0.95,0.97)});
          draw('Description',margin+8,y,9,bold);
          rightAlign('Qty',365,y,9,bold); rightAlign('Rate',451,y,9,bold); rightAlign('Amount',right-7,y,9,bold);
          y -= 25;
        };
        newPage();
        textLines(`Issue date: ${data.issueDate}    Due date: ${data.dueDate}`,margin,right-margin,10,font,muted);
        y -= 10;
        textLines('FROM',margin,right-margin,9,bold,muted);
        textLines(data.fromName,margin,right-margin,13,bold);
        textLines(data.fromDetails,margin,right-margin,10,font,muted);
        y -= 8;
        textLines('BILL TO',margin,right-margin,9,bold,muted);
        textLines(data.toName,margin,right-margin,13,bold);
        textLines(data.toDetails,margin,right-margin,10,font,muted);
        y -= 8;
        tableHeader();
        for (const line of calc.lines) {
          const lines = pdfWidthLines(line.description,font,10,265);
          for (let i=0;i<lines.length;i++) {
            if (y-19 < margin) { newPage(); tableHeader(); }
            draw(lines[i],margin+8,y,10);
            if (i===0) {
              // Amounts that would collide with adjacent columns are rejected clearly.
              for (const [value,width] of [[String(line.qty),54],[pdfCur(line.unitPrice),80],[pdfCur(line.lineTotal),88]]) {
                if (font.widthOfTextAtSize(pdfLatinText(value),9)>width) throw new Error('A quantity or monetary amount is too wide for the invoice layout. Use smaller values.');
              }
              rightAlign(String(line.qty),365,y,9);
              rightAlign(pdfCur(line.unitPrice),451,y,9);
              rightAlign(pdfCur(line.lineTotal),right-7,y,9,bold);
            }
            y -= 15;
          }
          page.drawLine({start:{x:margin,y:y+4},end:{x:right,y:y+4},thickness:0.5,color:rgb(0.88,0.89,0.91)});
          y -= 8;
        }
        ensure(110); y -= 10;
        const totalLine = (label, val, grand=false) => {
          draw(label,margin,y,grand?13:10,grand?bold:font,grand?ink:muted);
          rightAlign(val,right,y,grand?13:10,bold,grand?accent:ink);
          y -= grand?25:18;
        };
        totalLine('Subtotal',pdfCur(calc.subtotal));
        if(calc.discountAmount>0) totalLine(`Discount (${data.discountPercent}%)`,`-${pdfCur(calc.discountAmount)}`);
        if(calc.taxAmount>0) totalLine(`Tax (${data.taxPercent}%)`,pdfCur(calc.taxAmount));
        totalLine('Total due',pdfCur(calc.total),true);
        if(data.notes) {
          ensure(35); y -= 8;
          textLines('NOTES / PAYMENT TERMS',margin,right-margin,9,bold,muted);
          textLines(data.notes,margin,right-margin,10,font,muted);
        }
        const pages=pdf.getPages();
        pages.forEach((p,i)=>p.drawText(`Page ${i+1} of ${pages.length}`,{x:margin,y:26,size:9,font,color:muted}));
        const outBytes = await pdf.save();
        if (revision !== invoiceRevision) return;
        const safeName = data.invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'invoice';
        if (!downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${safeName}.pdf`)) throw new Error('Could not start download in this browser.');
        status.set(`Generated ${safeName}.pdf (${pages.length} page${pages.length===1?'':'s'}, ${fmtBytes(outBytes.byteLength)}) — download started ✓`, 'success');
      } catch (e) {
        if (revision === invoiceRevision) status.set(e.message || 'Could not generate invoice PDF.', 'error');
      }
    };

    [currency, invNum, issueDate, dueDate, fromName, fromDetails, toName, toDetails, taxRate, discountRate, notes].forEach((el) => {
      el.addEventListener('input', renderPreview);
      el.addEventListener('change', renderPreview);
    });

    const addItemBtn = btn({
      label: 'Add line item',
      variant: 'secondary',
      icon: 'plus',
      onClick: () => {
        if (stateItems.length >= 25) { status.set('Maximum 25 line items supported per invoice.', 'warning'); return; }
        stateItems.push({ description: '', qty: 1, unitPrice: '' });
        renderItemsEditor();
        renderPreview();
      },
    });

    const formCol = h('div', { class: 'invoice-form-col' },
      h('div', { class: 'field-row' },
        field({ label: 'Currency', control: currency }),
        field({ label: 'Invoice #', control: invNum }),
        field({ label: 'Issue date', control: issueDate }),
        field({ label: 'Due date', control: dueDate })),
      h('div', { class: 'field-row' },
        h('div', {}, field({ label: 'From (Your business)', control: fromName }), field({ label: 'Sender details', control: fromDetails })),
        h('div', {}, field({ label: 'Bill to (Client)', control: toName }), field({ label: 'Client details', control: toDetails }))),
      h('div', { class: 'invoice-items-head' },
        h('span', { class: 'field-legend', text: 'Line items (Description · Qty · Unit rate)' }),
        addItemBtn),
      itemsWrap,
      h('div', { class: 'field-row', style: 'margin-top:12px' },
        field({ label: 'Tax (%)', control: taxRate }),
        field({ label: 'Discount (%)', control: discountRate })),
      field({ label: 'Payment notes / terms', control: notes }),
      actionsRow(
        btn({ label: 'Download PDF Invoice', icon: 'download', onClick: buildPdf })
      ),
      status
    );

    renderItemsEditor();
    renderPreview();

    root.append(
      h('div', { class: 'invoice-workspace' }, formCol, previewSheet),
      privacyNote('Your invoice and PDF are created entirely in your browser — no details are uploaded or stored on any server.')
    );
  },

  'pdf-sign'(root) {
    let chosen = null;
    let totalPages = 0;
    let revision = 0;
    let outputBlob = null;
    let outputName = 'signed.pdf';
    const strokes = [];
    let currentStroke = null;

    const info = h('div', { style: 'margin-top:12px' });
    const sigMode = segControl({
      ariaLabel: 'Signature input method',
      options: [
        { v: 'draw', t: 'Draw signature' },
        { v: 'type', t: 'Type signature' },
      ],
      value: 'draw',
      onChange: () => { syncSigUi(); invalidate('Signature mode changed.'); },
    });
    const inkColor = select({
      ariaLabel: 'Ink color',
      options: [
        { v: '#111827', t: 'Black ink' },
        { v: '#1d4ed8', t: 'Royal blue ink' },
        { v: '#4f46e5', t: 'Indigo ink' },
      ],
      value: '#111827',
    });
    const penWidth = input({ type: 'range', min: '2', max: '7', step: '1', value: '3', 'aria-label': 'Pen thickness' });
    const typedName = input({ type: 'text', value: '', maxlength: 120, placeholder: 'Type your full name…', 'aria-label': 'Typed signature name' });
    const typedFont = select({
      ariaLabel: 'Signature style',
      options: [
        { v: 'italic 44px Georgia, "Times New Roman", serif', t: 'Classic Italic Serif' },
        { v: 'italic 46px "Brush Script MT", "Segoe Script", cursive', t: 'Script Cursive' },
        { v: '600 38px "Plus Jakarta Sans", system-ui, sans-serif', t: 'Clean Modern' },
      ],
      value: 'italic 44px Georgia, "Times New Roman", serif',
    });
    const pageChoice = select({
      ariaLabel: 'Page to sign',
      options: [
        { v: 'last', t: 'Last page (recommended)' },
        { v: 'first', t: 'First page' },
        { v: 'all', t: 'Every page' },
        { v: 'custom', t: 'Specific page number' },
      ],
      value: 'last',
    });
    const customPage = input({ type: 'number', min: '1', step: '1', value: '1', 'aria-label': 'Specific page number' });
    const customPageWrap = field({ label: 'Page #', control: customPage });
    customPageWrap.hidden = true;

    const posSel = select({
      ariaLabel: 'Signature placement',
      options: [
        { v: 'bottom-right', t: 'Bottom right' },
        { v: 'bottom-left', t: 'Bottom left' },
        { v: 'bottom-center', t: 'Bottom center' },
        { v: 'top-right', t: 'Top right' },
      ],
      value: 'bottom-right',
    });
    const scaleRange = input({ type: 'range', min: '14', max: '42', step: '2', value: '24', 'aria-label': 'Signature width percent' });
    const scaleLabel = h('span', { class: 'hint', text: '24% of page width' });
    const includeDate = switchChip({ label: 'Stamp today’s date under signature', checked: true });

    const padCanvas = h('canvas', { class: 'sig-pad-canvas', width: '640', height: '190', 'aria-label': 'Signature drawing canvas' });
    const padCtx = padCanvas.getContext?.('2d');
    const typedPreview = h('div', { class: 'sig-typed-preview', text: 'Your Signature' });
    const grid = statsGrid();
    const status = statusLine('Choose a PDF, draw or type your signature, pick placement, and click Sign PDF.');
    const dlBtn = btn({
      label: 'Download signed PDF',
      variant: 'secondary',
      icon: 'download',
      onClick: () => {
        if (!outputBlob) { status.set('Click Sign PDF first.', 'warning'); return; }
        if (!downloadBlob(outputBlob, outputName)) status.set('Could not start download in this browser.', 'error');
      },
    });
    dlBtn.disabled = true;

    const invalidate = (msg) => {
      revision++;
      outputBlob = null;
      dlBtn.disabled = true;
      grid.replaceChildren();
      if (msg) status.set(msg, 'info');
    };

    const redrawPad = () => {
      if (!padCtx) return;
      padCtx.clearRect(0, 0, padCanvas.width, padCanvas.height);
      padCtx.lineCap = 'round';
      padCtx.lineJoin = 'round';
      for (const s of strokes) {
        if (!s.points.length) continue;
        padCtx.strokeStyle = s.color;
        padCtx.lineWidth = s.width;
        padCtx.beginPath();
        padCtx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) padCtx.lineTo(s.points[i].x, s.points[i].y);
        if (s.points.length === 1) padCtx.lineTo(s.points[0].x + 0.5, s.points[0].y + 0.5);
        padCtx.stroke();
      }
    };

    const updateTypedPreview = () => {
      typedPreview.textContent = typedName.value.trim() || 'Your Signature';
      typedPreview.style.font = typedFont.value;
      typedPreview.style.color = inkColor.value;
    };

    const pointFromEvent = (e) => {
      const rect = padCanvas.getBoundingClientRect();
      const sx = padCanvas.width / Math.max(1, rect.width);
      const sy = padCanvas.height / Math.max(1, rect.height);
      return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
    };

    padCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      padCanvas.setPointerCapture?.(e.pointerId);
      currentStroke = { color: inkColor.value, width: Number(penWidth.value) || 3, points: [pointFromEvent(e)] };
      strokes.push(currentStroke);
      redrawPad();
      invalidate();
    });
    padCanvas.addEventListener('pointermove', (e) => {
      if (!currentStroke) return;
      e.preventDefault();
      currentStroke.points.push(pointFromEvent(e));
      redrawPad();
    });
    const endStroke = () => { currentStroke = null; invalidate(); };
    padCanvas.addEventListener('pointerup', endStroke);
    padCanvas.addEventListener('pointercancel', endStroke);

    const drawWrap = h('div', { class: 'sig-draw-wrap' },
      padCanvas,
      h('div', { class: 'sig-pad-controls' },
        field({ label: 'Ink color', control: inkColor }),
        field({ label: 'Stroke width', control: penWidth }),
        actionsRow(
          btn({ label: 'Undo', variant: 'secondary', small: true, onClick: () => { strokes.pop(); redrawPad(); invalidate(); } }),
          btn({ label: 'Clear pad', variant: 'ghost', small: true, onClick: () => { strokes.length = 0; redrawPad(); invalidate('Signature pad cleared.'); } })
        )));

    const typeWrap = h('div', { class: 'sig-type-wrap' },
      h('div', { class: 'field-row' },
        field({ label: 'Signature text', control: typedName }),
        field({ label: 'Style', control: typedFont })),
      typedPreview);

    const syncSigUi = () => {
      const isDraw = sigMode.getValue() === 'draw';
      drawWrap.hidden = !isDraw;
      typeWrap.hidden = isDraw;
      updateTypedPreview();
    };
    syncSigUi();

    typedName.addEventListener('input', () => { updateTypedPreview(); invalidate(); });
    typedFont.addEventListener('change', () => { updateTypedPreview(); invalidate(); });
    inkColor.addEventListener('change', () => { updateTypedPreview(); invalidate(); });
    pageChoice.addEventListener('change', () => {
      customPageWrap.hidden = pageChoice.value !== 'custom';
      invalidate();
    });
    scaleRange.addEventListener('input', () => {
      scaleLabel.textContent = `${scaleRange.value}% of page width`;
      invalidate();
    });
    [customPage, posSel].forEach((el) => el.addEventListener('change', () => invalidate()));
    customPage.addEventListener('input', () => invalidate());
    includeDate.addEventListener('change', () => invalidate());
    window.addEventListener('pagehide', () => invalidate(), {once:true});

    const zone = dropzone({
      accept: 'application/pdf,.pdf',
      multiple: false,
      title: 'Choose a PDF to sign or drop it here',
      sub: 'Signed 100% locally — your document and signature never leave your device',
      onReject: () => { revision++; chosen = null; totalPages = 0; info.replaceChildren(); invalidate('File must be a valid PDF up to 100 MB.'); },
      onFiles: async ([file]) => {
        if (!file) return;
        if (file.size > 100 * 1024 * 1024) { chosen=null; totalPages=0; info.replaceChildren(); invalidate(); status.set('Choose a PDF up to 100 MiB.', 'error'); return; }
        revision++;
        chosen = file;
        outputName = `${String(file.name).replace(/\.pdf$/i, '')}-signed.pdf`;
        info.replaceChildren(filePill(file, () => {
          revision++; chosen = null; totalPages = 0; info.replaceChildren(); invalidate('PDF removed.');
        }));
        invalidate(`Loaded ${file.name} (${fmtBytes(file.size)}). Draw or type your signature and click Sign PDF.`);
      },
    });

    const renderSignaturePng = async () => {
      const isDraw = sigMode.getValue() === 'draw';
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 190;
      const ctx = c.getContext('2d');
      if (!ctx) throw new Error('Could not initialize signature canvas.');
      if (isDraw) {
        if (!strokes.length) throw new Error('Draw your signature on the pad first (or switch to Type signature).');
        ctx.drawImage(padCanvas, 0, 0);
      } else {
        const text = typedName.value.trim();
        if (!text) throw new Error('Enter your name for the typed signature.');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.fillStyle = inkColor.value;
        ctx.font = typedFont.value;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, c.width / 2, c.height / 2, c.width - 40);
      }
      // Crop transparent padding so the selected signature width refers to the ink,
      // rather than to unused portions of a 640×190 canvas.
      const rgba=ctx.getImageData(0,0,c.width,c.height).data;
      let minX=c.width,minY=c.height,maxX=-1,maxY=-1;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(rgba[(y*c.width+x)*4+3]>0){
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
      if(maxX<0)throw new Error('No visible signature ink found. Draw or type your signature.');
      minX=Math.max(0,minX-6);minY=Math.max(0,minY-6);maxX=Math.min(c.width-1,maxX+6);maxY=Math.min(c.height-1,maxY+6);
      const trimmed=document.createElement('canvas');trimmed.width=maxX-minX+1;trimmed.height=maxY-minY+1;
      trimmed.getContext('2d').drawImage(c,minX,minY,trimmed.width,trimmed.height,0,0,trimmed.width,trimmed.height);
      const blob = await new Promise((res) => trimmed.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Could not encode signature PNG.');
      return { bytes: new Uint8Array(await blob.arrayBuffer()), width: trimmed.width, height: trimmed.height };
    };

    const run = async () => {
      if (!chosen) { status.set('Choose a PDF file first.', 'warning'); return; }
      const ver = ++revision;
      outputBlob = null;
      dlBtn.disabled = true;
      status.set('Embedding signature into PDF locally…', 'info');
      try {
        const sig = await renderSignaturePng();
        const bytes = await readFile(chosen, 'buffer');
        if (ver !== revision) return;
        const PDFLib = await loadPdfLib();
        const doc = await PDFLib.PDFDocument.load(bytes);
        totalPages = doc.getPageCount();
        if (totalPages < 1) throw new Error('PDF contains no pages.');

        let targetIndices = [];
        if (pageChoice.value === 'first') targetIndices = [0];
        else if (pageChoice.value === 'last') targetIndices = [totalPages - 1];
        else if (pageChoice.value === 'all') targetIndices = doc.getPageIndices();
        else {
          const pNum = Number(customPage.value);
          if (!Number.isInteger(pNum) || pNum < 1 || pNum > totalPages) {
            throw new Error(`Page number must be between 1 and ${totalPages}.`);
          }
          targetIndices = [pNum - 1];
        }

        if(ver!==revision)return;
        const pngImg = await doc.embedPng(sig.bytes);
        const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        const addDate = includeDate.querySelector('input').checked;
        const date = new Date();
        const dateStamp = `Signed ${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;

        const geometry=inspectPdfPages(PDFLib,doc);
        for(const idx of targetIndices){
          const page=doc.getPage(idx),{crop,rotation,interpretable,userUnit}=geometry[idx];
          if(!interpretable||userUnit!==1)throw new Error(`Page ${idx+1} has unsupported visible page geometry or UserUnit.`);
          const angle=((rotation%360)+360)%360;
          const pw=angle%180?crop.height:crop.width,ph=angle%180?crop.width:crop.height;
          const rot=PDFLib.degrees(angle);
          const point=(x,y)=>{
            const [px,py]=angle===0?[x,y]:angle===90?[crop.width-y,x]:angle===180?[crop.width-x,crop.height-y]:[y,crop.height-x];
            return {x:crop.x+px,y:crop.y+py};
          };
          const dateWidth=font.widthOfTextAtSize(dateStamp,8.5);
          if(addDate&&(pw<dateWidth+4||ph<20))throw new Error(`Page ${idx+1} is too small for the date stamp. Disable the date stamp or choose a larger page.`);
          const rect=computeSignatureRect(pw,ph,sig.width,sig.height,{position:posSel.value,scalePercent:Number(scaleRange.value)||24,margin:36,reservedHeight:addDate?12:0});
          const origin=point(rect.x,rect.y+(addDate?12:0));
          page.drawImage(pngImg,{...origin,width:rect.width,height:rect.height,rotate:rot});
          if(addDate){
            const dateX=Math.min(Math.max(2,rect.x),pw-dateWidth-2);
            page.drawText(dateStamp,{...point(dateX,rect.y),size:8.5,font,rotate:rot,color:PDFLib.rgb(.35,.37,.42)});
          }
        }

        const outBytes = await doc.save();
        if (ver !== revision) return;
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });
        dlBtn.disabled = false;
        grid.set([
          { label: 'Pages signed', value: `${targetIndices.length} of ${totalPages}` },
          { label: 'Placement', value: posSel.value.replace('-', ' ') },
          { label: 'Signed PDF size', value: fmtBytes(outBytes.byteLength), kind: 'good' },
        ]);
        status.set(`Signed ${targetIndices.length} page${targetIndices.length === 1 ? '' : 's'} locally ✓ Click Download signed PDF.`, 'success');
      } catch (e) {
        if (ver === revision) status.set(e.message || 'Could not sign this PDF. Encrypted PDFs are not supported.', 'error');
      }
    };

    root.append(
      zone,
      info,
      h('div', { style: 'margin-top:14px' }, field({ label: 'Signature method', control: sigMode })),
      drawWrap,
      typeWrap,
      h('div', { class: 'field-row', style: 'margin-top:14px;align-items:end' },
        field({ label: 'Apply to', control: pageChoice }),
        customPageWrap,
        field({ label: 'Position', control: posSel }),
        field({ label: 'Signature width', control: h('div', { style: 'display:flex;align-items:center;gap:10px' }, scaleRange, scaleLabel) })),
      h('div', { class: 'switch-row', style: 'margin:10px 0 14px' }, includeDate),
      actionsRow(
        btn({ label: 'Sign PDF', icon: 'check-circle', onClick: run }),
        dlBtn
      ),
      grid,
      status,
      privacyNote('Visual signature embedding runs 100% locally in your browser. Note: this adds a visual handwritten/typed signature image, not a cryptographic PKI certificate.')
    );
  },

  'markdown-to-pdf'(root) {
    const SAMPLE_MD = `# Q2 Product Launch Brief

Prepared for **Engineering & Design** — clean, watermark-free PDF generated directly in your browser.

## Key Objectives

- Ship instant, local-first document workflows with zero server uploads
- Maintain sub-second page load performance across desktop and mobile
- Keep PDF exports crisp with real selectable vector typography

## Launch Checklist

1. Finalize release notes and changelog
2. Run automated accessibility and mobile layout checks
3. Publish production build and verify sitemap coverage

> Privacy guarantee: every character of this document is converted to PDF inside your browser tab using pdf-lib.

## Release Command

\`\`\`
npm run check
npm run build
\`\`\`

---

Thank you for reviewing this brief.`;

    const titleIn = input({ type: 'text', value: 'document', placeholder: 'document', 'aria-label': 'PDF file name' });
    const pageSize = select({
      ariaLabel: 'Page size',
      options: [
        { v: 'a4', t: 'A4 (210 × 297 mm)' },
        { v: 'letter', t: 'US Letter (8.5 × 11 in)' },
      ],
      value: 'a4',
    });
    const fontSel = select({
      ariaLabel: 'Font family',
      options: [
        { v: 'Helvetica', t: 'Helvetica (Sans-serif)' },
        { v: 'TimesRoman', t: 'Times Roman (Serif)' },
        { v: 'Courier', t: 'Courier (Monospace)' },
      ],
      value: 'Helvetica',
    });
    const fontSizeSel = select({
      ariaLabel: 'Body font size',
      options: [
        { v: '10', t: '10 pt (Compact)' },
        { v: '11', t: '11 pt (Standard)' },
        { v: '12', t: '12 pt (Comfortable)' },
      ],
      value: '11',
    });
    const pageNums = switchChip({ label: 'Show page numbers', checked: true });

    const mdArea = textarea({
      rows: 16,
      mono: true,
      value: '',
      placeholder: 'Write Markdown or plain text here…',
      'aria-label': 'Markdown document input',
    });
    const paper = h('div', { class: 'mdpdf-paper', role: 'region', 'aria-label': 'Live PDF document preview' });
    const grid = statsGrid();
    const status = statusLine('Enter your own Markdown or load a text file. Optionally load the labeled example to try the editor.');

    let markdownRevision=0;
    const fileInput = h('input', { type: 'file', accept: '.md,.markdown,.txt,text/markdown,text/plain', style: 'display:none', 'aria-label': 'Load Markdown or text file' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      fileInput.value = '';
      const token=++markdownRevision;
      if (f.size > 2 * 1024 * 1024) { status.set('File must be 2 MiB or smaller.', 'error'); return; }
      try {
        const text=await readFile(f, 'text');
        if(token!==markdownRevision)return;
        mdArea.value = text;
        titleIn.value = String(f.name).replace(/\.(md|markdown|txt)$/i, '') || 'document';
        renderPreview();
        status.set(`Loaded ${f.name} locally ✓`, 'success');
      } catch(e) { if(token===markdownRevision)status.set(e.message||'Could not read text file.','error'); }
    });

    const renderPreview = () => {
      markdownRevision++;
      const blocks = parseMarkdownBlocks(mdArea.value);
      const nodes = [];
      for (const b of blocks) {
        if (b.type === 'h1') nodes.push(h('h1', { text: b.text }));
        else if (b.type === 'h2') nodes.push(h('h2', { text: b.text }));
        else if (b.type === 'h3') nodes.push(h('h3', { text: b.text }));
        else if (b.type === 'ul') nodes.push(h('ul', {}, b.items.map((it) => h('li', { text: it }))));
        else if (b.type === 'ol') nodes.push(h('ol', {}, b.items.map((it) => h('li', { text: it }))));
        else if (b.type === 'quote') nodes.push(h('blockquote', { text: b.text }));
        else if (b.type === 'code') nodes.push(h('pre', {}, h('code', { text: b.text })));
        else if (b.type === 'hr') nodes.push(h('hr'));
        else nodes.push(h('p', { text: b.text }));
      }
      paper.replaceChildren(...(nodes.length ? nodes : [h('p', { class: 'hint', text: 'Start typing Markdown on the left to preview your PDF page.' })]));
      const words = mdArea.value.trim() ? mdArea.value.trim().split(/\s+/).length : 0;
      grid.set([
        { label: 'Blocks', value: String(blocks.length) },
        { label: 'Words', value: words.toLocaleString('en-US') },
        { label: 'Page size', value: pageSize.value === 'a4' ? 'A4' : 'Letter' },
      ]);
    };

    const exportPdf = async () => {
      const token=++markdownRevision;
      if(mdArea.value.length>2*1024*1024){status.set('Text exceeds 2 million characters.','error');return;}
      const blocks = parseMarkdownBlocks(mdArea.value);
      if (!blocks.length) { status.set('Enter some Markdown or text before exporting.', 'warning'); return; }
      status.set('Building multi-page vector PDF locally…', 'info');
      try {
        const PDFLib = await loadPdfLib();
        if(token!==markdownRevision)return;
        const doc = await PDFLib.PDFDocument.create();
        const fontMap = {
          Helvetica: [PDFLib.StandardFonts.Helvetica, PDFLib.StandardFonts.HelveticaBold],
          TimesRoman: [PDFLib.StandardFonts.TimesRoman, PDFLib.StandardFonts.TimesRomanBold],
          Courier: [PDFLib.StandardFonts.Courier, PDFLib.StandardFonts.CourierBold],
        };
        const [regKey, boldKey] = fontMap[fontSel.value] || fontMap.Helvetica;
        const regFont = await doc.embedFont(regKey);
        const boldFont = await doc.embedFont(boldKey);
        const monoFont = await doc.embedFont(PDFLib.StandardFonts.Courier);

        const [pw, ph] = pageSize.value === 'letter' ? [612, 792] : [595.28, 841.89];
        const marginX = 52;
        const marginTop = 56;
        const marginBottom = 54;
        const maxWidth = pw - marginX * 2;
        const baseSize = Number(fontSizeSel.value) || 11;

        let page = doc.addPage([pw, ph]);
        let y = ph - marginTop;

        const ensureSpace = (needed) => {
          if (y - needed < marginBottom) {
            page = doc.addPage([pw, ph]);
            y = ph - marginTop;
          }
        };

        const drawWrapped = (text, { font = regFont, size = baseSize, color = PDFLib.rgb(0.12, 0.14, 0.2), indent = 0, lineGap = 1.42 } = {}) => {
          const avail = Math.max(80, maxWidth - indent);
          const lines = pdfWidthLines(text,font,size,avail);
          const step = size * lineGap;
          for (const line of lines) {
            ensureSpace(step);
            page.drawText(line, { x: marginX + indent, y: y - size, size, font, color });
            y -= step;
          }
        };

        for (const b of blocks) {
          if (b.type === 'h1') {
            y -= 4;
            drawWrapped(b.text, { font: boldFont, size: baseSize + 9, color: PDFLib.rgb(0.06, 0.08, 0.14), lineGap: 1.28 });
            page.drawLine({ start: { x: marginX, y: y + 2 }, end: { x: pw - marginX, y: y + 2 }, thickness: 0.8, color: PDFLib.rgb(0.84, 0.86, 0.92) });
            y -= 10;
          } else if (b.type === 'h2') {
            y -= 8;
            drawWrapped(b.text, { font: boldFont, size: baseSize + 4.5, color: PDFLib.rgb(0.11, 0.13, 0.22), lineGap: 1.3 });
            y -= 4;
          } else if (b.type === 'h3') {
            y -= 6;
            drawWrapped(b.text, { font: boldFont, size: baseSize + 2, color: PDFLib.rgb(0.18, 0.2, 0.3), lineGap: 1.32 });
            y -= 3;
          } else if (b.type === 'ul') {
            for (const it of b.items) drawWrapped(`-  ${it}`, { indent: 12, lineGap: 1.38 });
            y -= 6;
          } else if (b.type === 'ol') {
            b.items.forEach((it, idx) => drawWrapped(`${idx + 1}.  ${it}`, { indent: 12, lineGap: 1.38 }));
            y -= 6;
          } else if (b.type === 'quote') {
            const startY = y, quotePage=page;
            drawWrapped(b.text, { indent: 16, color: PDFLib.rgb(0.32, 0.36, 0.45), lineGap: 1.4 });
            if (quotePage===page && startY > y) {
              page.drawLine({ start: { x: marginX + 5, y: startY - 2 }, end: { x: marginX + 5, y: y + 4 }, thickness: 2.5, color: PDFLib.rgb(0.31, 0.27, 0.9) });
            }
            y -= 8;
          } else if (b.type === 'code') {
            const codeLines = b.text.split('\n');
            const codeSize = Math.max(8.5, baseSize - 1.5);
            const step = codeSize * 1.4;
            for (const ln of codeLines.flatMap(line=>pdfWidthLines(line,monoFont,codeSize,maxWidth-20,{preserveWhitespace:true}))) {
              ensureSpace(step + 6);
              page.drawRectangle({ x: marginX, y: y - step, width: maxWidth, height: step + 2, color: PDFLib.rgb(0.95, 0.96, 0.98) });
              page.drawText(ln, { x: marginX + 10, y: y - codeSize - 1, size: codeSize, font: monoFont, color: PDFLib.rgb(0.12, 0.15, 0.24) });
              y -= step;
            }
            y -= 10;
          } else if (b.type === 'hr') {
            ensureSpace(16);
            y -= 6;
            page.drawLine({ start: { x: marginX, y }, end: { x: pw - marginX, y }, thickness: 0.75, color: PDFLib.rgb(0.82, 0.84, 0.89) });
            y -= 12;
          } else {
            drawWrapped(b.text, { lineGap: 1.45 });
            y -= 7;
          }
        }

        if (pageNums.querySelector('input').checked) {
          const allPages = doc.getPages();
          allPages.forEach((p, idx) => {
            const label = `Page ${idx + 1} of ${allPages.length}`;
            const w = regFont.widthOfTextAtSize(label, 9);
            p.drawText(label, { x: (pw - w) / 2, y: 26, size: 9, font: regFont, color: PDFLib.rgb(0.48, 0.52, 0.6) });
          });
        }

        const pdfBytes = await doc.save();
        if(token!==markdownRevision)return;
        const safeName = (titleIn.value.trim() || 'document').replace(/[^a-zA-Z0-9._-]+/g, '-');
        const fname = safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`;
        if(!downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), fname))throw new Error('Could not start download in this browser.');
        status.set(`Download started: ${fname} (${doc.getPageCount()} page${doc.getPageCount() === 1 ? '' : 's'}, ${fmtBytes(pdfBytes.byteLength)}) locally ✓`, 'success');
      } catch (e) {
        if(token===markdownRevision)status.set(e.message || 'Could not generate PDF.', 'error');
      }
    };

    mdArea.addEventListener('input', renderPreview);
    pageSize.addEventListener('change', renderPreview);
    [titleIn,fontSel,fontSizeSel,pageNums].forEach(el=>el.addEventListener('change',()=>{markdownRevision++;}));
    titleIn.addEventListener('input',()=>{markdownRevision++;});
    window.addEventListener('pagehide',()=>{markdownRevision++;},{once:true});

    root.append(
      fileInput,
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Output filename', control: titleIn }),
        field({ label: 'Page size', control: pageSize }),
        field({ label: 'Font', control: fontSel }),
        field({ label: 'Body size', control: fontSizeSel })),
      h('div', { class: 'switch-row', style: 'margin:4px 0 12px' }, pageNums),
      h('div', { class: 'mdpdf-workspace' },
        field({ label: 'Markdown / Plain text', control: mdArea }),
        h('div', {},
          h('span', { class: 'field-legend', text: 'Live page preview' }),
          paper)),
      actionsRow(
        btn({ label: 'Download PDF', icon: 'download', onClick: exportPdf }),
        btn({ label: 'Load example', variant: 'secondary', onClick:()=>{if(mdArea.value.trim()){status.set('Clear your editor before loading an example.','warning');return;}mdArea.value=SAMPLE_MD;renderPreview();status.set('Example document loaded. Replace it with your own content before use.','info');} }),
        btn({ label: 'Load .md / .txt file', variant: 'secondary', icon: 'upload', onClick: () => fileInput.click() }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { mdArea.value = ''; renderPreview(); status.set('Cleared.', 'info'); } })
      ),
      grid,
      status,
      privacyNote('Your Markdown and text are converted into a real selectable vector PDF directly in your browser using pdf-lib — zero uploads and zero watermarks.')
    );
    renderPreview();
  },
};

export function parseMarkdownBlocks(raw) {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  const stripInline = (s) => s
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .trim();

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { i++; continue; }
    if (trimmed.startsWith('```')) {
      i++;
      const codeLines = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) { codeLines.push(lines[i]); i++; }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', text: codeLines.join('\n') });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) { blocks.push({ type: 'hr' }); i++; continue; }
    const hm = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (hm) { blocks.push({ type: `h${hm[1].length}`, text: stripInline(hm[2]) }); i++; continue; }
    if (/^>\s?/.test(trimmed)) {
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) { q.push(stripInline(lines[i].trim().replace(/^>\s?/, ''))); i++; }
      blocks.push({ type: 'quote', text: q.join(' ') });
      continue;
    }
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) { items.push(stripInline(lines[i].trim().replace(/^[-*+]\s+/, ''))); i++; }
      blocks.push({ type: 'ul', items });
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) { items.push(stripInline(lines[i].trim().replace(/^\d+\.\s+/, ''))); i++; }
      blocks.push({ type: 'ol', items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|>\s?|[-*+]\s|\d+\.\s|-{3,}$|\*{3,}$|_{3,}$)/.test(lines[i].trim())) {
      para.push(stripInline(lines[i].trim()));
      i++;
    }
    if (para.length) blocks.push({ type: 'p', text: para.join(' ') });
  }
  return blocks;
}

export function wrapPdfLines(text, maxChars = 75) {
  const limit = Math.max(10, Math.floor(Number(maxChars) || 75));
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const out = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      if (w.length <= limit) line = w;
      else {
        for (let k = 0; k < w.length; k += limit) out.push(w.slice(k, k + limit));
      }
    } else if (line.length + 1 + w.length <= limit) {
      line += ` ${w}`;
    } else {
      out.push(line);
      if (w.length <= limit) line = w;
      else {
        for (let k = 0; k < w.length; k += limit) {
          const seg = w.slice(k, k + limit);
          if (k + limit < w.length) out.push(seg);
          else line = seg;
        }
      }
    }
  }
  if (line) out.push(line);
  return out;
}

// Standard built-in PDF fonts support the Latin/WinAnsi repertoire only.
// Preserve text where possible and reject unsupported content rather than silently corrupt it.
export function pdfLatinText(value) {
  const text=String(value ?? '').replace(/₹/g,'INR ').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/\u2022/g,'*').replace(/\t/g,'    ');
  if (/[^\x20-\x7e\xA0-\xFF€]/u.test(text)) throw new Error('This PDF font does not support some entered characters. Use Latin text (including standard Western European accented letters) or export with a Unicode-capable PDF editor.');
  return text;
}

export function pdfWidthLines(value,font,size,width,{preserveWhitespace=false}={}) {
  const text=pdfLatinText(value);
  if (!text) return [''];
  const pieces=preserveWhitespace ? [...text] : text.split(/\s+/);
  const lines=[]; let line='';
  for (const piece of pieces) {
    const next=line+(line&&!preserveWhitespace?' ':'')+piece;
    if(font.widthOfTextAtSize(next,size)<=width){line=next;continue;}
    if(line){lines.push(line);line='';}
    for(const char of piece){
      if(line && font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line='';}
      if(font.widthOfTextAtSize(char,size)>width) throw new Error('PDF text is too wide for the selected layout.');
      line+=char;
    }
  }
  if(line || !lines.length) lines.push(line);
  return lines;
}

export function pdfCompressionStats(originalBytes, outputBytes) {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0) throw new Error('Original file size must be positive.');
  if (!Number.isFinite(outputBytes) || outputBytes <= 0) throw new Error('Output file size must be positive.');
  const savedBytes = originalBytes - outputBytes;
  const savedPercent = (savedBytes / originalBytes) * 100;
  return { originalBytes, outputBytes, savedBytes, savedPercent };
}

export function calculateInvoice({ items = [], taxPercent = 0, discountPercent = 0 }) {
  if (!Array.isArray(items) || !items.length) throw new Error('Add at least one invoice line item.');
  if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) throw new Error('Tax rate must be between 0% and 100%.');
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new Error('Discount rate must be between 0% and 100%.');
  const currencyRound = n => {
    if (!Number.isFinite(n) || n<0 || n>Number.MAX_SAFE_INTEGER/100) throw new Error('Invoice amount exceeds supported currency precision.');
    return Math.round((n+Number.EPSILON)*100)/100;
  };
  const lines = items.map((item) => {
    const qty = Number(item.qty);
    const unitPrice = Number(item.unitPrice);
    if (!Number.isFinite(qty) || qty < 0) throw new Error('Item quantity cannot be negative.');
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Item unit price cannot be negative.');
    const lineTotal = currencyRound(qty * unitPrice);
    return {description:String(item.description || ''), qty, unitPrice, lineTotal};
  });
  const subtotal = currencyRound(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const discountAmount = currencyRound(subtotal * (discountPercent / 100));
  const taxable = currencyRound(Math.max(0, subtotal - discountAmount));
  const taxAmount = currencyRound(taxable * (taxPercent / 100));
  const total = currencyRound(taxable + taxAmount);
  return { lines, subtotal, discountAmount, taxAmount, total };
}

export function computeSignatureRect(pageW, pageH, sigW, sigH, { position = 'bottom-right', scalePercent = 24, margin = 36, reservedHeight = 0 } = {}) {
  if (!Number.isFinite(pageW) || pageW <= 0 || !Number.isFinite(pageH) || pageH <= 0) throw new Error('Invalid PDF page dimensions.');
  if (!Number.isFinite(sigW) || sigW <= 0 || !Number.isFinite(sigH) || sigH <= 0) throw new Error('Invalid signature dimensions.');
  const pct = Math.min(60, Math.max(8, Number(scalePercent) || 24));
  const ratio = sigH / sigW;
  if (!Number.isFinite(reservedHeight) || reservedHeight < 0 || pageH <= reservedHeight) throw new Error('Page is too small for signature placement.');
  margin = Math.max(0, Math.min(Number(margin)||0, pageW*0.15, (pageH-reservedHeight)*0.15));
  // Keep the image and optional date fully on the page, including very small
  // pages and unusual tall signatures.
  const width = Math.min(pageW - margin * 2, pageW * (pct / 100), (pageH-margin*2-reservedHeight)/ratio);
  const height = width * ratio;
  let x = margin;
  let y = margin;
  if (position === 'bottom-right') { x = Math.max(margin, pageW - width - margin); y = margin; }
  else if (position === 'bottom-left') { x = margin; y = margin; }
  else if (position === 'bottom-center') { x = Math.max(margin, (pageW - width) / 2); y = margin; }
  else if (position === 'top-right') { x = Math.max(margin, pageW - width - margin); y = Math.max(margin, pageH - height - margin - reservedHeight); }
  return { x, y, width, height };
}

export function mount(id) { mountTool(id, defs); }
export const __test = { parseRanges, fitRect, organizePdf, pdfCompressionStats, calculateInvoice, computeSignatureRect, parseMarkdownBlocks, wrapPdfLines };
