// =============================================================================
// iHaveTools — Data tools: csv-to-json, json-to-csv, json-lines-converter
// Includes an RFC 4180-compliant CSV parser (quotes, escaped quotes,
// embedded commas/newlines) — no naive splitting.
// =============================================================================
import { parseConversionJson } from './developer.js';
import { h, field, input, textarea, select, switchChip, btn, actionsRow, resultPanel, statusLine, statsGrid, table, toast, readFile, dropzone, downloadBlob, mountTool } from '../ui.js';

// Bounds apply to pasted input as well as uploaded text. They are deliberately
// independent of file size because small sparse inputs can expand dramatically.
const MAX_TEXT = 1_000_000, MAX_ROWS = 10_000, MAX_COLUMNS = 256, MAX_CELLS = 250_000, MAX_OUTPUT = 10_000_000;

/* ═══════════════════════════ RFC 4180 CSV parser ═══════════════════════════ */
export function parseCsv(text, { delimiter = ',', headerRow = true, headerNames = null, allowDuplicateHeaders = false } = {}) {
  if (text.length > MAX_TEXT) throw new Error('CSV input exceeds 1,000,000 characters.');
  if (text.startsWith('\uFEFF')) text = text.slice(1); // UTF-8 BOM, not a header character
  const rows = [];
  let row = [];
  let fieldBuf = '';
  let inQuotes = false, closedQuote = false;
  let i = 0, cells = 0;
  const n = text.length;
  const endField = () => {
    if (row.length >= MAX_COLUMNS || ++cells > MAX_CELLS) throw new Error('CSV exceeds the limit of 256 columns or 250,000 cells.');
    row.push(fieldBuf); fieldBuf = ''; closedQuote = false;
  };
  const endRow = () => {
    if (rows.length >= MAX_ROWS) throw new Error('CSV exceeds the limit of 10,000 rows, including the header.');
    endField(); rows.push(row); row = [];
  };
  if (!text.length) throw new Error('Paste some CSV text first.');
  if (![';', ',', '\t', '|'].includes(delimiter)) throw new Error('Choose a valid delimiter.');
  while (i < n) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { fieldBuf += '"'; i += 2; continue; }
        inQuotes = false; closedQuote = true; i++; continue;
      }
      fieldBuf += c; i++; continue;
    }
    if (closedQuote && c !== delimiter && c !== '\r' && c !== '\n') throw new Error(`Unexpected character after closing quote at position ${i + 1}.`);
    if (c === '"') {
      if (fieldBuf === '' && !closedQuote) { inQuotes = true; i++; continue; }
      throw new Error(`Unexpected double quote at position ${i + 1} — quotes are only valid at the start of a field.`);
    }
    if (c === delimiter) { endField(); i++; continue; }
    if (c === '\r' || c === '\n') { endRow(); if (c === '\r' && text[i + 1] === '\n') i++; i++; continue; }
    fieldBuf += c; i++;
  }
  if (inQuotes) throw new Error('A quoted field was left open — check for a missing closing double quote.');
  if (fieldBuf !== '' || row.length || closedQuote) endRow();
  if (!rows.length) throw new Error('No rows found in the CSV input.');
  const width = rows.reduce((max,r) => Math.max(max,r.length), 0);
  const ragged = rows.filter((r) => r.length !== width).length;
  if (ragged) throw new Error(`${ragged} row${ragged === 1 ? ' has' : 's have'} a different number of columns than the widest row (${width}). Check for missing delimiters.`);
  let headers;
  if (headerNames !== null) {
    if (!Array.isArray(headerNames) || headerNames.some(h => typeof h !== 'string')) throw new Error('Replacement keys must be a JSON array of strings.');
    if (headerNames.length !== width) throw new Error(`Provide exactly ${width} replacement key${width === 1 ? '' : 's'}, one per source column.`);
    headers = headerNames;
  } else {
    headers = headerRow ? rows[0].map((hd, k) => hd === '' ? `column_${k + 1}` : hd) : rows[0].map((_, k) => `column_${k + 1}`);
  }
  if (!allowDuplicateHeaders && new Set(headers).size !== headers.length) throw new Error('Duplicate column headers would overwrite data. Give every column a unique header.');
  return { headers, rows: headerRow ? rows.slice(1) : rows, sourceHeader: headerRow ? rows[0] : null };
}

// Optional full-width replacement names preserve even empty, comma-containing
// and whitespace-containing keys. A blank field retains the default behavior.
export function parseCsvHeaderNames(text) {
  if (text.length > 100_000) throw new Error('Replacement keys exceed 100,000 characters.');
  if (!text.trim()) return null;
  let names;
  try { names = JSON.parse(text); } catch { throw new Error('Replacement keys must be a JSON array of strings.'); }
  if (!Array.isArray(names) || names.some(h => typeof h !== 'string')) throw new Error('Replacement keys must be a JSON array of strings.');
  if (names.length > MAX_COLUMNS) throw new Error('Choose at most 256 replacement keys.');
  if (new Set(names).size !== names.length) throw new Error('Duplicate replacement keys would overwrite data.');
  return names;
}

export function parseCsvPositions(text) {
  if (text.length > 2048) throw new Error('Column positions exceed 2,048 characters.');
  if (!text.trim()) return null;
  const parts = text.split(',').map(x => x.trim());
  if (parts.length > MAX_COLUMNS || parts.some(x => !/^[1-9]\d{0,2}$/.test(x) || Number(x) > MAX_COLUMNS)) throw new Error('Column positions must be whole numbers from 1 to 256, separated by commas.');
  const positions = parts.map(Number);
  if (new Set(positions).size !== positions.length) throw new Error('Duplicate column positions are not allowed.');
  return positions;
}

export function csvToJson(text, opts = {}) {
  const parsed = parseCsv(text, opts);
  let { headers, rows } = parsed;
  if (opts.positions != null) {
    const positions = opts.positions;
    if (!Array.isArray(positions) || !positions.length || positions.length > MAX_COLUMNS || positions.some(n => !Number.isInteger(n) || n < 1 || n > headers.length)) throw new Error(`Column positions must be between 1 and ${headers.length}.`);
    if (new Set(positions).size !== positions.length) throw new Error('Duplicate column positions are not allowed.');
    const indices = positions.map(n => n - 1);
    headers = indices.map(i => headers[i]);
    rows = rows.map(row => indices.map(i => row[i]));
  }
  // Estimate pretty JSON size before multiplying long header names across rows.
  const keySizes = headers.map(h => JSON.stringify(h).length);
  let estimate = 2;
  for (const row of rows) {
    estimate += 8;
    for (let i = 0; i < headers.length; i++) {
      estimate += keySizes[i] + JSON.stringify(opts.coerceTypes ? coerce(row[i]) : row[i]).length + 10;
      if (estimate > MAX_OUTPUT) throw new Error('Converted JSON would exceed the 10,000,000 character output limit.');
    }
  }
  return rows.map((r) => Object.fromEntries(headers.map((hd, k) => [hd, opts.coerceTypes ? coerce(r[k] ?? '') : (r[k] ?? '')])));
}
function coerce(v) {
  if (v === '') return '';
  const t = v.trim();
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (/^-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(t) && t.length < 16) {
    const n = Number(t), significand = t.split(/[eE]/)[0];
    if (Number.isFinite(n) && (!Number.isInteger(n) || Number.isSafeInteger(n)) && !(n === 0 && /[1-9]/.test(significand)) && !Object.is(n, -0)) return n;
  }
  return v;
}
export function csvToJsonString(text, opts = {}) { return JSON.stringify(csvToJson(text, opts), null, 2); }

/* ═══════════════════════════ JSON → CSV ═══════════════════════════ */
// Comma mode is the original convenience syntax. JSON mode preserves exact
// keys including commas, surrounding spaces and the empty string.
export function parseCsvColumns(text, mode = 'simple') {
  if (text.length > 100000) throw new Error('Column list exceeds 100,000 characters.');
  if (!['simple', 'json'].includes(mode)) throw new Error('Choose a valid column-list format.');
  if (!text.trim()) return null;
  let columns;
  if (mode === 'simple') columns = text.split(',').map(s => s.trim()).filter(Boolean);
  else {
    try { columns = JSON.parse(text); }
    catch { throw new Error('Columns must be a JSON array of strings, such as ["name, full"," id "].'); }
    if (!Array.isArray(columns) || columns.some(c => typeof c !== 'string')) throw new Error('Columns must be a JSON array of strings.');
  }
  if (columns.length > MAX_COLUMNS) throw new Error('Choose at most 256 columns.');
  if (new Set(columns).size !== columns.length) throw new Error('Duplicate selected columns would repeat data. Choose unique columns.');
  return columns.length ? columns : null;
}

export function jsonToCsv(jsonText, { delimiter = ',', columns = null, includeHeader = true } = {}) {
  if (![';', ',', '\t', '|'].includes(delimiter)) throw new Error('Choose a valid delimiter.');
  const data = parseConversionJson(jsonText);
  if (!Array.isArray(data)) throw new Error('The JSON must be an array of objects — wrap single objects in an array.');
  if (!data.length) throw new Error('The array is empty — there is nothing to convert.');
  if (data.length > MAX_ROWS) throw new Error('JSON array exceeds the limit of 10,000 rows.');
  const objs = data.map((row, i) => {
    if (row === null || typeof row !== 'object' || Array.isArray(row)) throw new Error(`Row ${i + 1} is not an object. Flatten nested structures first.`);
    return row;
  });
  let headers = columns && columns.length ? columns : [...new Set(objs.flatMap((o) => Object.keys(o)))];
  if (headers.length > MAX_COLUMNS || headers.length * objs.length > MAX_CELLS) throw new Error('CSV output exceeds the limit of 256 columns or 250,000 cells.');
  if (!headers.length) throw new Error('No columns found — the objects have no keys.');
  if (new Set(headers).size !== headers.length) throw new Error('Duplicate selected columns would repeat data. Choose unique columns.');
  const cell = (v) => {
    if (v == null) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (s.includes('"') || s.includes(delimiter) || /[\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  // Quote a single empty field so a one-column empty record is not confused
  // with a missing/trailing line, especially when the header is omitted.
  const line = values => values.map(cell).join(delimiter) || '""';
  const lines = [];
  if (includeHeader) lines.push(line(headers));
  for (const o of objs) lines.push(line(headers.map((hd) => Object.hasOwn(o, hd) ? o[hd] : undefined)));
  return lines.join('\n');
}

/* ═══════════════════════════ JSON Lines ═══════════════════════════ */
export function jsonlToJsonArray(text) {
  if (text.length > MAX_TEXT) throw new Error('JSON Lines input exceeds 1,000,000 characters.');
  const lines = text.split(/\r?\n/);
  if (lines.length > MAX_ROWS + 1 || (lines.length === MAX_ROWS + 1 && lines.at(-1) !== '')) throw new Error('JSON Lines input exceeds 10,000 lines.');
  if (!lines.some(l => l.trim())) throw new Error('Paste some JSON Lines first.');
  const out = [];
  const errors = [];
  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    try { out.push(parseConversionJson(line)); }
    catch (e) { errors.push({ line: idx + 1, message: e.message }); }
  });
  if (errors.length) {
    const e = new Error(`${errors.length} line${errors.length === 1 ? '' : 's'} could not be parsed — first problem on line ${errors[0].line}: ${errors[0].message}`);
    e.lineErrors = errors.slice(0, 5);
    throw e;
  }
  return out;
}
export function jsonArrayToJsonl(text) {
  const data = parseConversionJson(text);
  if (!Array.isArray(data)) throw new Error('The JSON must be an array — JSON Lines is one value per line, so an array converts to multiple lines.');
  if (!data.length) throw new Error('An empty array has no JSON Lines records to output.');
  if (data.length > MAX_ROWS) throw new Error('JSON array exceeds 10,000 records.');
  return data.map((o) => JSON.stringify(o)).join('\n') + '\n';
}

// Bound formatted output before JSON.stringify allocates indentation. Inputs have
// already passed depth and size checks; this prevents many deep JSONL records
// from expanding into an unexpectedly huge pretty-printed result.
export function prettyJsonBounded(value) {
  const stack = [{ value, depth: 0 }];
  let estimate = 2;
  while (stack.length) {
    const item = stack.pop(), v = item.value;
    estimate += item.depth * 2 + 8;
    if (v && typeof v === 'object') {
      if (Array.isArray(v)) {
        for (const entry of v) stack.push({ value: entry, depth: item.depth + 1 });
      } else {
        for (const [key, entry] of Object.entries(v)) {
          estimate += JSON.stringify(key).length + 4;
          stack.push({ value: entry, depth: item.depth + 1 });
        }
      }
    } else estimate += JSON.stringify(v).length;
    if (estimate > MAX_OUTPUT) throw new Error('Formatted JSON would exceed the 10,000,000 character output limit.');
  }
  return JSON.stringify(value, null, 2);
}

// Import is intentionally separate from conversion: JSONL has two directions.
// A revision invalidates pending reads when users edit, change options or leave.
function localDataImport({ inp, out, status, revision, accept, title, extensions, maxChars = MAX_TEXT }) {
  const zone = dropzone({ accept, title, sub: `UTF-8 text only, up to 4 MiB and ${maxChars.toLocaleString('en-US')} characters. Read locally.`,
    onReject: () => { revision.value++; zone.clear(); out.placeholder(); status.set('Selection rejected. Existing input was kept; choose a file up to 4 MiB.', 'error'); },
    onFiles: async files => {
      zone.clear(); const token = ++revision.value; out.placeholder();
      try {
        const file = files[0];
        if (!file || !extensions.test(file.name)) throw new Error('Choose a supported text file.');
        if (file.size > 4 * 1024 * 1024) throw new Error('File exceeds 4 MiB.');
        status.set('Reading file locally…', 'info');
        const bytes = await readFile(file, 'buffer');
        if (token !== revision.value) return;
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new Error('File is not valid UTF-8 text.'); }
        if (text.length > maxChars) throw new Error(`File exceeds ${maxChars.toLocaleString('en-US')} characters.`);
        inp.value = text; status.set('File loaded locally. Choose a conversion action.', 'success');
      } catch (e) { if (token === revision.value) { out.placeholder(); status.set(`${e.message} Existing input was kept.`, 'error'); } }
    } });
  return zone;
}

/** Infer compile-time scaffolding from one bounded JSON sample, not a schema. */
export function jsonToTypeScript(raw) {
  if(typeof raw!=='string'||raw.length>300000)throw new Error('JSON input must be at most 300,000 characters.');
  const data=parseConversionJson(raw);let nodes=0,work=0;
  const infer=(value,depth)=>{
    if(++nodes>10000||depth>30)throw new Error('Sample exceeds 10,000 values or 30 nesting levels.');
    let output;
    if(value===null)output='null';
    else if(Array.isArray(value)) {
      if(!value.length)output='unknown[]';
      else {const types=new Set();for(const item of value){types.add(infer(item,depth+1));if(types.size>200)throw new Error('Array has more than 200 distinct inferred types.');}output=`Array<${[...types].join(' | ')}>`;}
    } else if(typeof value==='object') {
      const keys=Object.keys(value);output=keys.length ? `{ ${keys.map(key=>`${JSON.stringify(key)}: ${infer(value[key],depth+1)};`).join(' ')} }` : 'Record<string, unknown>';
    } else output=typeof value;
    work+=output.length;if(output.length>200000||work>2000000)throw new Error('Inferred type exceeds the output complexity limit.');
    return output;
  };
  return `export type Root = ${infer(data,0)};\n`;
}
/** Select and reorder delimited columns without interpreting the first row as keys. */
export function extractCsvColumns(raw, {delimiter=',', positions=null}={}) {
  const {headers,rows}=parseCsv(raw,{delimiter,headerRow:false});
  const selected=positions===null?headers.map((_,i)=>i+1):positions;
  if(!Array.isArray(selected)||!selected.length||selected.length>MAX_COLUMNS||selected.some(n=>!Number.isSafeInteger(n)||n<1||n>headers.length))throw new Error(`Choose column positions from 1 to ${headers.length}.`);
  if(new Set(selected).size!==selected.length)throw new Error('Duplicate column positions are not allowed.');
  return {text:serializeDelimitedRows(rows.map(row=>selected.map(n=>row[n-1])),delimiter),rowCount:rows.length,columnCount:selected.length};
}

/** CSV viewer keeps all field values as strings and bounds its rendered page. */
export function csvViewerPage(raw, {delimiter=',',headerRow=true,query='',page=0,filterColumn=null,sortColumn=null,sortDirection='original'}={}) {
  return csvViewerParsedPage(parseCsv(raw,{delimiter,headerRow,allowDuplicateHeaders:true}), {query,page,filterColumn,sortColumn,sortDirection});
}
function csvViewerFilteredRows(parsed, {query='',filterColumn=null,sortColumn=null,sortDirection='original'}={}) {
  if(String(query).length>1000)throw new Error('Filter exceeds 1,000 characters.');
  const width=parsed.headers.length;
  for(const [col,label] of [[filterColumn,'Filter'],[sortColumn,'Sort']]) if(col!==null&&(!Number.isSafeInteger(col)||col<1||col>width))throw new Error(`${label} column must be between 1 and ${width}.`);
  if(!['original','asc','desc'].includes(sortDirection))throw new Error('Choose a valid sort order.');
  if(sortDirection!=='original'&&sortColumn===null)throw new Error('Choose a sort column when sorting.');
  const term=String(query).toLowerCase();
  const rows=term?parsed.rows.filter(row=>filterColumn===null?row.some(cell=>cell.toLowerCase().includes(term)):row[filterColumn-1].toLowerCase().includes(term)):parsed.rows.slice();
  if(sortDirection!=='original'){
    const index=sortColumn-1,sign=sortDirection==='asc'?1:-1;
    rows.sort((a,b)=>{const x=a[index].toLowerCase(),y=b[index].toLowerCase();return x<y?-sign:x>y?sign:0;});
  }
  return rows;
}
function csvViewerParsedPage(parsed, {page=0,...options}={}) {
  if(!Number.isSafeInteger(page)||page<0)throw new Error('Invalid page.');
  const filtered=csvViewerFilteredRows(parsed,options);
  const pageSize=Math.max(1,Math.min(40,Math.floor(10000/parsed.headers.length))),pages=Math.max(1,Math.ceil(filtered.length/pageSize)),current=Math.min(page,pages-1);
  return {headers:parsed.headers, rows:filtered.slice(current*pageSize,(current+1)*pageSize), total:parsed.rows.length, matches:filtered.length,page:current,pages,pageSize};
}
/** Export the full filtered view, not the current page. Keep original header cells. */
export function csvViewerExport(raw, {delimiter=',',headerRow=true,...options}={}) {
  return csvViewerParsedExport(parseCsv(raw,{delimiter,headerRow,allowDuplicateHeaders:true}),delimiter,options);
}
function csvViewerParsedExport(parsed,delimiter,options) {
  const rows=csvViewerFilteredRows(parsed,options);
  if(!rows.length)throw new Error('No matching data rows to export.');
  return serializeDelimitedRows(parsed.sourceHeader?[parsed.sourceHeader,...rows]:rows,delimiter);
}
function serializeDelimitedRows(rows,delimiter) {
  let length=0;const lines=[];
  for(const row of rows){const line=row.map(value=>/["\r\n]/.test(value)||value.includes(delimiter)?`"${value.replace(/"/g,'""')}"`:value).join(delimiter)||'""';length+=line.length+(lines.length?1:0);if(length>MAX_OUTPUT)throw new Error('Output exceeds 10,000,000 characters.');lines.push(line);}
  return lines.join('\n');
}

/* ═══════════════════════════ UI definitions ═══════════════════════════ */
const defs = {
  'csv-column-extractor'(root) {
    const text=textarea({rows:8,value:'name,city,code\nAda,"London, UK",001\nGrace,New York,002'}),delimiter=select({value:',',options:[{v:',',t:'Comma'},{v:';',t:'Semicolon'},{v:'\t',t:'Tab'},{v:'|',t:'Pipe'}]}),positions=input({type:'text',placeholder:'e.g. 3,1 (blank = all)'}),status=statusLine(''),out=resultPanel({label:'Extracted CSV',download:true,downloadName:'extracted.csv',downloadMime:'text/plain;charset=utf-8'}),revision={value:0};
    const clear=()=>{revision.value++;out.placeholder();status.set('Input or options changed. Extract again.');};
    for(const el of [text,delimiter,positions])el.addEventListener(el.tagName==='SELECT'?'change':'input',clear);window.addEventListener('pagehide',()=>revision.value++);
    const run=()=>{revision.value++;try{const r=extractCsvColumns(text.value,{delimiter:delimiter.value,positions:parseCsvPositions(positions.value)});out.set(r.text);status.set(`Extracted ${r.columnCount} columns from ${r.rowCount} rows. Review spreadsheet formula risks before opening.`, 'success');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(field({label:'CSV input',control:text,hint:'Up to 1,000,000 UTF-16 code units, 10,000 rows, 256 columns and 250,000 cells.'}),localDataImport({inp:text,out,status,revision,accept:'.csv,.tsv,.txt,text/plain,text/csv',title:'Choose a CSV or TSV file',extensions:/\.(?:csv|tsv|txt)$/i}),h('div',{class:'field-row'},field({label:'Delimiter',control:delimiter}),field({label:'Column positions',control:positions,hint:'1-based comma-separated positions in output order; blank selects all. First row is included unchanged as data.'})),h('p',{class:'hint',text:'Values are not sanitized. Spreadsheet programs may execute formula-like cells, even when quoted; review untrusted content before opening.'}),actionsRow(btn({label:'Extract columns',onClick:run})),status,out.panel);
  },
  'json-to-typescript'(root) {
    const text=textarea({rows:10,value:'{"name":"Ada","scores":[1,2],"active":true}'}),out=resultPanel({label:'TypeScript type',download:true,downloadName:'types.ts',downloadMime:'text/plain;charset=utf-8'}),status=statusLine('');let revision={value:0};
    const invalidate=()=>{revision.value++;out.placeholder();status.set('Input changed. Generate again.');};text.addEventListener('input',invalidate);window.addEventListener('pagehide',()=>revision.value++);
    const run=()=>{revision.value++;try{out.set(jsonToTypeScript(text.value));status.set('Generated a starting type from this sample. Review it against the actual API contract.','success');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(field({label:'JSON sample',control:text,hint:'At most 300,000 characters, 10,000 values and 30 nesting levels.'}),localDataImport({inp:text,out,status,revision,accept:'.json,application/json',title:'Choose a JSON file',extensions:/\.json$/i,maxChars:300000}),actionsRow(btn({label:'Generate TypeScript',onClick:run})),status,out.panel);
  },
  'csv-viewer'(root) {
    const text=textarea({rows:8,value:'name,code,city\nAda,001,"London, UK"\nGrace,002,New York'}),delimiter=select({value:',',options:[{v:',',t:'Comma'},{v:';',t:'Semicolon'},{v:'\t',t:'Tab'},{v:'|',t:'Pipe'}]}),header=select({value:'yes',options:[{v:'yes',t:'First row is header'},{v:'no',t:'No header row'}]}),query=input({type:'text',placeholder:'Optional literal filter'}),filterColumn=input({type:'number',min:'1',max:'256',step:'1',placeholder:'Blank = any column'}),sortColumn=input({type:'number',min:'1',max:'256',step:'1',placeholder:'Column position'}),sortDirection=select({value:'original',options:[{v:'original',t:'Original order'},{v:'asc',t:'Text ascending'},{v:'desc',t:'Text descending'}]}),status=statusLine(''),result=h('div',{});let page=0,parsed=null,revision={value:0};
    const resetView=()=>{result.replaceChildren();prev.disabled=true;next.disabled=true;exportButton.disabled=true;};
    const clear=()=>{revision.value++;page=0;parsed=null;resetView();status.set('Input or options changed. Open table again.');}; for(const el of [text,delimiter,header])el.addEventListener(el.tagName==='SELECT'?'change':'input',clear);window.addEventListener('pagehide',()=>revision.value++);
    const number=el=>el.value.trim()===''?null:Number(el.value);
    const options=()=>({query:query.value,filterColumn:number(filterColumn),sortColumn:number(sortColumn),sortDirection:sortDirection.value});
    const render=()=>{try{const r=csvViewerParsedPage(parsed,{...options(),page});page=r.page;result.replaceChildren(table({headers:r.headers,rows:r.rows}));status.set(`${r.matches} matching rows of ${r.total}. Page ${r.page+1} of ${r.pages}; up to ${r.pageSize} rows shown.`, 'info');prev.disabled=r.page===0;next.disabled=r.page+1>=r.pages;exportButton.disabled=r.matches===0;}catch(e){resetView();status.set(e.message,'error');}};
    const prev=btn({label:'Previous page',variant:'secondary',disabled:true,onClick:()=>{page--;render();}}),next=btn({label:'Next page',variant:'secondary',disabled:true,onClick:()=>{page++;render();}}),exportButton=btn({label:'Download filtered rows',variant:'secondary',disabled:true,onClick:()=>{try{if(!parsed)throw new Error('Open a table first.');const output=csvViewerParsedExport(parsed,delimiter.value,options());if(!downloadBlob(new Blob([output],{type:'text/plain;charset=utf-8'}),'filtered.csv'))throw new Error('Download was blocked by your browser.');status.set('Download requested. Values are not formula-sanitized; review before opening in spreadsheet software.','info');}catch(e){status.set(e.message,'error');}}});
    for(const el of [query,filterColumn,sortColumn,sortDirection])el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{page=0;if(parsed)render();});
    const adapter={placeholder:()=>{resetView();parsed=null;}};
    root.append(field({label:'CSV input',control:text,hint:'Maximum 1,000,000 characters, 10,000 rows and 256 columns.'}),localDataImport({inp:text,out:adapter,status,revision,accept:'.csv,.tsv,.txt,text/plain,text/csv',title:'Choose a CSV or TSV file',extensions:/\.(?:csv|tsv|txt)$/i}),h('div',{class:'field-row'},field({label:'Delimiter',control:delimiter}),field({label:'Header mode',control:header}),field({label:'Filter rows',control:query,hint:'Case-insensitive literal substring.'}),field({label:'Filter column',control:filterColumn,hint:'Optional 1-based position; blank searches every column.'}),field({label:'Sort column',control:sortColumn,hint:'1-based position, required for sorting.'}),field({label:'Sort order',control:sortDirection,hint:'Text order, case-insensitive; no numeric or date conversion.'})),h('p',{class:'hint',text:'Export includes all matching rows, not only this page. Values are not formula-sanitized; spreadsheet software can execute untrusted formula-like cells even when quoted.'}),actionsRow(btn({label:'Open table',onClick:()=>{revision.value++;page=0;try{parsed=parseCsv(text.value,{delimiter:delimiter.value,headerRow:header.value==='yes',allowDuplicateHeaders:true});render();}catch(e){parsed=null;resetView();status.set(e.message,'error');}}}),prev,next,exportButton),status,result);
  },

  'csv-to-json'(root) {
    const inp = textarea({ rows: 10, value: 'name,role,city\nAda,engineer,"London"\nGrace,"Admiral, USN","New York"', placeholder: 'Paste CSV…' });
    const delim = select({ options: [{ v: ',', t: 'Comma ,' }, { v: ';', t: 'Semicolon ;' }, { v: '\t', t: 'Tab' }, { v: '|', t: 'Pipe |' }], value: ',' });
    const header = switchChip({ label: 'First row is a header', checked: true });
    const names = input({ type: 'text', placeholder: '["name","city"]' });
    const positions = input({ type: 'text', placeholder: 'e.g. 2,1 (blank = all)' });
    const coerceTypes = switchChip({ label: 'Infer basic types (may change values)', checked: false });
    const status = statusLine('Quoted fields, escaped quotes ("") and multi-line values are all handled.');
    const out = resultPanel({ label: 'JSON', download: true, downloadName: 'data.json', downloadMime: 'application/json;charset=utf-8' });
    const zoneWrap = h('div', {});
    let revision = 0;
    window.addEventListener('pagehide', () => { revision++; });
    const invalidate = () => { revision++; out.placeholder(); status.set('Input or options changed. Convert again.', 'info'); };
    [inp, delim, header, coerceTypes, names, positions].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    const run = () => {
      revision++;
      try {
        const json = csvToJsonString(inp.value, { delimiter: delim.value, headerRow: header.querySelector('input').checked, coerceTypes: coerceTypes.querySelector('input').checked, headerNames: parseCsvHeaderNames(names.value), positions: parseCsvPositions(positions.value) });
        out.set(json);
        const rows = JSON.parse(json).length;
        status.set(`${rows} record${rows === 1 ? '' : 's'} converted ✓`, 'success');
      } catch (e) { out.placeholder(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'CSV input', control: inp }),
      zoneWrap,
      h('div', { class: 'field-row', style: 'align-items:end;margin-top:12px' },
        field({ label: 'Delimiter', control: delim }),
        field({ label: 'Options', control: header }),
        field({ label: 'Value types', control: coerceTypes, hint: 'Default preserves every value as text. Type inference also keeps leading-zero identifiers and unsafe numbers as text.' })),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Replacement keys (optional)', control: names, hint: 'JSON array with one unique string per source column, e.g. ["name","city"]. Blank uses the source or generated headers.' }),
        field({ label: 'Column positions (optional)', control: positions, hint: '1-based positions, e.g. 2,1 to select and reorder. Blank includes all.' })),
      actionsRow(btn({ label: 'Convert to JSON', icon: 'table', onClick: run })),
      status, h('p', { class: 'hint', text: 'By default, blank headers get generated names. Replacement keys preserve exact spaces and empty names. The header switch still controls whether the first row is skipped. Integer-like keys may appear in numeric order in JSON. Header whitespace is preserved; a leading UTF-8 BOM is removed. Type inference can round decimals and change text. CSV text is limited to 1,000,000 characters, 10,000 rows, 256 columns and 250,000 cells; UTF-8 uploads to 10 MiB. Invalid or oversized files do not replace existing input.' }), h('br'), out.panel);
    import('../ui.js').then(({ dropzone }) => {
      const zone = dropzone({
        accept: '.csv,text/csv,text/plain', title: '…or drop a .csv file', sub: 'UTF-8 text only, up to 10 MiB and 1,000,000 characters. Read locally.',
        onReject: () => { revision++; zone.clear(); out.placeholder(); status.set('Selection rejected. Existing CSV input was kept; choose a file no larger than 10 MiB.', 'error'); },
        onFiles: async (files) => {
          zone.clear();
          const token = ++revision; out.placeholder();
          try {
            if (files[0].size > 10 * 1024 * 1024) throw new Error('Choose a CSV file no larger than 10 MiB.');
            status.set('Reading CSV locally…', 'info');
            const bytes = await readFile(files[0], 'buffer');
            if (token !== revision) return;
            let text;
            try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new Error('File is not valid UTF-8 text.'); }
            if (text.length > MAX_TEXT) throw new Error('File exceeds 1,000,000 characters.');
            inp.value = text; run();
          } catch (e) { if (token === revision) { out.placeholder(); status.set(`${e.message} Existing CSV input was kept.`, 'error'); } }
        },
      });
      zoneWrap.append(zone);
    });
  },

  'json-to-csv'(root) {
    const inp = textarea({ rows: 10, value: '[{"name":"Ada","role":"engineer","city":"London"},{"name":"Grace","role":"Admiral, USN","city":"New York"}]', placeholder: 'Paste a JSON array of objects…' });
    const delim = select({ options: [{ v: ',', t: 'Comma ,' }, { v: ';', t: 'Semicolon ;' }, { v: '\t', t: 'Tab' }, { v: '|', t: 'Pipe |' }], value: ',' });
    const cols = input({ type: 'text', placeholder: 'e.g. name, city (blank = all columns)' });
    const colMode = select({ options: [{v:'simple', t:'Comma-separated names'}, {v:'json', t:'JSON array (exact names)'}], value:'simple' });
    const header = switchChip({ label: 'Include header row', checked: true });
    const status = statusLine('CSV quoting does not prevent spreadsheet formula execution. Treat untrusted cells as text when opening in spreadsheet software.');
    const out = resultPanel({ label: 'CSV', download: true, downloadName: 'data.csv', downloadMime: 'text/csv;charset=utf-8' });
    const revision = { value: 0 };
    window.addEventListener('pagehide', () => { revision.value++; }, { once:true });
    const invalidate = () => { revision.value++; out.placeholder(); status.set('Input or options changed. Convert again.', 'info'); };
    [inp, delim, cols, colMode, header].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    const run = () => {
      revision.value++;
      try {
        const csv = jsonToCsv(inp.value, {
          delimiter: delim.value,
          includeHeader: header.querySelector('input').checked,
          columns: parseCsvColumns(cols.value, colMode.value),
        });
        out.set(csv);
        status.set('CSV created. Quoting does not prevent spreadsheet formula execution; treat untrusted values as text.', 'info');
      } catch (e) { out.placeholder(); status.set(e.message, 'error'); }
    };
    const zone = localDataImport({ inp, out, status, revision, accept: '.json,application/json,text/plain', title: 'Choose a JSON file or drop it here', extensions: /\.json$/i });
    root.append(field({ label: 'JSON array', control: inp }), zone,
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Delimiter', control: delim }),
        field({ label: 'Column format', control: colMode }), field({ label: 'Columns', control: cols, hint: 'Blank selects all. For exact keys with commas or spaces, select JSON array and enter e.g. ["name, full"," id "].' }), field({ label: 'Header', control: header })),
      actionsRow(btn({ label: 'Convert to CSV', icon: 'table', onClick: run })),
      status, h('p', { class: 'hint', text: 'Missing, null and empty-string values all become empty cells; nested values become JSON text. Decimal numbers may round; use strings for exact values. Quoting does not prevent spreadsheet formulas. Limit: 1,000,000 input characters, 10,000 rows, 256 columns, 250,000 cells; file import up to 4 MiB.' }), h('br'), out.panel);
  },

  'json-lines-converter'(root) {
    const inp = textarea({ rows: 10, value: '{"name":"Ada","year":1815}\n{"name":"Grace","year":1906}', placeholder: 'Paste JSON or JSON Lines…' });
    const status = statusLine('JSONL is one JSON value per line — the format of choice for logs and streaming data.');
    const out = resultPanel({ label: 'Result' });
    const revision = { value: 0 }; let resultKind = null;
    window.addEventListener('pagehide', () => { revision.value++; }, { once:true });
    const download = btn({ label: 'Download result', icon: 'download', variant: 'secondary', onClick: () => {
      if (!resultKind || !out.text) return;
      const ok = downloadBlob(new Blob([out.text], {type: resultKind === 'json' ? 'application/json;charset=utf-8' : 'application/x-ndjson;charset=utf-8'}), resultKind === 'json' ? 'converted.json' : 'converted.jsonl');
      status.set(ok ? 'Download requested; check your browser downloads.' : 'Could not start the download.', ok ? 'success' : 'error');
    } });
    download.disabled = true;
    const resetResult = () => { resultKind = null; download.disabled = true; out.placeholder(); };
    inp.addEventListener('input', () => { revision.value++; resetResult(); status.set('Input changed. Convert again.', 'info'); });
    const zone = localDataImport({ inp, out: { placeholder: resetResult }, status, revision, accept: '.json,.jsonl,.ndjson,.txt,application/json,text/plain', title: 'Choose a JSON or JSON Lines file', extensions: /\.(json|jsonl|ndjson|txt)$/i });
    const runTo = (dir) => {
      revision.value++; resetResult();
      try {
        if (dir === 'to-jsonl') {
          out.set(jsonArrayToJsonl(inp.value)); resultKind = 'jsonl'; download.disabled = false;
          out.panel.querySelector('.result-body pre').style.whiteSpace = 'pre';
          status.set('Array → JSON Lines ✓', 'success');
        } else {
          out.panel.querySelector('.result-body pre').style.whiteSpace = 'pre-wrap';
          const arr = jsonlToJsonArray(inp.value);
          out.set(prettyJsonBounded(arr)); resultKind = 'json'; download.disabled = false;
          status.set(`${arr.length} records parsed ✓`, 'success');
        }
      } catch (e) {
        resetResult();
        status.set(e.message, 'error');
        // Do not put errors in the downloadable result panel.
      }
    };
    root.append(field({ label: 'Input (JSON array or JSON Lines)', control: inp }), zone,
      actionsRow(
        btn({ label: 'Array → JSONL', icon: 'brackets', onClick: () => runTo('to-jsonl') }),
        btn({ label: 'JSONL → Array', variant: 'secondary', icon: 'braces', onClick: () => runTo('to-json') }), download),
      status, h('p', { class: 'hint', text: 'Duplicate object keys and unsafe integers are rejected. Decimal numbers use binary floating-point and may round; use strings for exact values. Limit: 1,000,000 input characters, 10,000 lines or records and 10,000,000 formatted output characters; file import up to 4 MiB.' }), h('br'), out.panel);
  },

  'yaml-to-json'(root) {
    const sampleYaml = `# Application config\nname: iHaveTools\nversion: 2\nprivacy:\n  uploads: false\n  offlineReady: true\ncategories:\n  - PDF & Documents\n  - Image\n  - Developer\nendpoints:\n  - path: /tools/yaml-to-json/\n    public: true\n`;
    const inp = textarea({ rows: 12, value: sampleYaml, placeholder: 'Paste YAML or JSON here…' });
    const indent = select({ options: [{ v: '2', t: '2 spaces' }, { v: '4', t: '4 spaces' }], value: '2' });
    const status = statusLine('Convert YAML to formatted JSON or JSON to clean YAML — 100% locally in your browser.');
    const out = resultPanel({ label: 'Converted output' });
    const revision = { value: 0 };
    let resultKind = null;
    window.addEventListener('pagehide', () => { revision.value++; }, { once: true });

    const download = btn({
      label: 'Download result', icon: 'download', variant: 'secondary',
      onClick: () => {
        if (!resultKind || !out.text) return;
        const ok = downloadBlob(
          new Blob([out.text], { type: resultKind === 'json' ? 'application/json;charset=utf-8' : 'application/yaml;charset=utf-8' }),
          resultKind === 'json' ? 'converted.json' : 'converted.yaml'
        );
        status.set(ok ? 'Download requested; check your browser downloads.' : 'Could not start the download.', ok ? 'success' : 'error');
      },
    });
    download.disabled = true;

    const resetResult = () => { resultKind = null; download.disabled = true; out.placeholder(); };
    inp.addEventListener('input', () => { revision.value++; resetResult(); status.set('Input changed. Choose a conversion direction.', 'info'); });
    indent.addEventListener('change', () => { revision.value++; resetResult(); });

    const zone = localDataImport({
      inp, out: { placeholder: resetResult }, status, revision,
      accept: '.yaml,.yml,.json,.txt,application/json,text/plain',
      title: 'Choose a YAML or JSON file or drop it here',
      extensions: /\.(yaml|yml|json|txt)$/i,
    });

    const runDir = (dir) => {
      revision.value++; resetResult();
      try {
        const sp = Number(indent.value) || 2;
        if (dir === 'to-json') {
          out.set(yamlToJson(inp.value, sp));
          resultKind = 'json'; download.disabled = false;
          status.set('YAML → JSON converted ✓', 'success');
        } else {
          out.set(jsonToYaml(inp.value, sp));
          resultKind = 'yaml'; download.disabled = false;
          status.set('JSON → YAML converted ✓', 'success');
        }
      } catch (e) {
        resetResult();
        status.set(e.message, 'error');
      }
    };

    const swap = btn({
      label: 'Swap into input', variant: 'ghost', icon: 'swap',
      onClick: () => {
        if (!out.text) return;
        inp.value = out.text;
        resetResult();
        status.set('Moved output into input. Click convert to go the other way.', 'info');
      },
    });

    root.append(
      field({ label: 'YAML or JSON input', control: inp }),
      zone,
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Indentation', control: indent })),
      actionsRow(
        btn({ label: 'YAML → JSON', icon: 'braces', onClick: () => runDir('to-json') }),
        btn({ label: 'JSON → YAML', variant: 'secondary', icon: 'code', onClick: () => runDir('to-yaml') }),
        swap,
        download
      ),
      status,
      h('p', { class: 'hint', text: 'Supports standard YAML 1.2 mappings, nested lists, quoted strings, numbers, booleans, nulls, inline arrays/objects, comments, and | / > block scalars. Anchors/aliases and custom tags are not supported. Limit: 500,000 characters.' }),
      h('br'),
      out.panel
    );
  },
};

/* ═══════════════════════════ YAML ⇄ JSON engine (bounded, safe) ═══════════════════════════ */
const MAX_YAML_TEXT = 500_000;

function stripYamlComment(line) {
  let inSingle = false, inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" && !inDouble) {
      if (inSingle && line[i + 1] === "'") { i++; continue; }
      inSingle = !inSingle;
    } else if (c === '"' && !inSingle) {
      if (inDouble && line[i - 1] === '\\') continue;
      inDouble = !inDouble;
    } else if (c === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

function splitYamlKeyVal(str) {
  let inSingle = false, inDouble = false, brace = 0, bracket = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === "'" && !inDouble) { if (inSingle && str[i + 1] === "'") { i++; continue; } inSingle = !inSingle; }
    else if (c === '"' && !inSingle) { if (inDouble && str[i - 1] === '\\') continue; inDouble = !inDouble; }
    else if (!inSingle && !inDouble) {
      if (c === '{') brace++;
      else if (c === '}') brace--;
      else if (c === '[') bracket++;
      else if (c === ']') bracket--;
      else if (c === ':' && brace === 0 && bracket === 0 && (i + 1 === str.length || str[i + 1] === ' ' || str[i + 1] === '\t')) {
        return [str.slice(0, i).trim(), str.slice(i + 1).trim()];
      }
    }
  }
  return null;
}

function parseYamlScalar(raw, lineNo) {
  const s = raw.trim();
  if (s === '' || s === 'null' || s === 'Null' || s === 'NULL' || s === '~') return null;
  if (s === 'true' || s === 'True' || s === 'TRUE') return true;
  if (s === 'false' || s === 'False' || s === 'FALSE') return false;
  if (s.startsWith('"')) {
    try { return JSON.parse(s); } catch { throw new Error(`Invalid double-quoted string on line ${lineNo}.`); }
  }
  if (s.startsWith("'")) {
    if (!s.endsWith("'") || s.length < 2) throw new Error(`Unterminated single-quoted string on line ${lineNo}.`);
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
    return parseFlowYaml(s, lineNo);
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
  }
  return s;
}

function splitFlowItems(inner, lineNo) {
  const parts = [];
  let buf = '', inS = false, inD = false, depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === "'" && !inD) { if (inS && inner[i + 1] === "'") { buf += "''"; i++; continue; } inS = !inS; buf += c; }
    else if (c === '"' && !inS) { if (inD && inner[i - 1] === '\\') { buf += c; continue; } inD = !inD; buf += c; }
    else if (!inS && !inD) {
      if (c === '[' || c === '{') { depth++; buf += c; }
      else if (c === ']' || c === '}') { depth--; if (depth < 0) throw new Error(`Unexpected "${c}" on line ${lineNo}.`); buf += c; }
      else if (c === ',' && depth === 0) { parts.push(buf.trim()); buf = ''; }
      else buf += c;
    } else buf += c;
  }
  if (inS || inD || depth !== 0) throw new Error(`Unclosed flow collection on line ${lineNo}.`);
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function parseFlowYaml(s, lineNo) {
  if (s.startsWith('[')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitFlowItems(inner, lineNo).map((item) => parseYamlScalar(item, lineNo));
  }
  const inner = s.slice(1, -1).trim();
  if (!inner) return {};
  const obj = {};
  for (const entry of splitFlowItems(inner, lineNo)) {
    const kv = splitYamlKeyVal(entry);
    if (!kv) throw new Error(`Expected key: value inside flow object on line ${lineNo}.`);
    const key = String(parseYamlScalar(kv[0], lineNo));
    if (Object.hasOwn(obj, key)) throw new Error(`Duplicate key "${key}" on line ${lineNo}.`);
    obj[key] = parseYamlScalar(kv[1], lineNo);
  }
  return obj;
}

export function parseYaml(text) {
  const src = String(text ?? '');
  if (!src.trim()) throw new Error('Paste some YAML first.');
  if (src.length > MAX_YAML_TEXT) throw new Error(`YAML input exceeds the ${MAX_YAML_TEXT.toLocaleString('en-US')}-character limit.`);
  const rawLines = src.replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const raw = rawLines[idx];
    if (/^\t/.test(raw)) throw new Error(`Tabs are not allowed for YAML indentation (line ${idx + 1}). Use spaces.`);
    const clean = stripYamlComment(raw);
    if (!clean.trim() || clean.trim() === '---' || clean.trim() === '...') continue;
    const indent = clean.match(/^ */)[0].length;
    lines.push({ indent, text: clean.slice(indent), raw, lineNo: idx + 1 });
  }
  if (!lines.length) throw new Error('YAML document contains no data.');

  let pos = 0;
  let nodes = 0;
  const bump = (lineNo) => { if (++nodes > 50_000) throw new Error(`YAML exceeds the 50,000-node safety limit (line ${lineNo}).`); };

  function readBlockScalar(parentIndent, style, startLineNo) {
    const rawIdxStart = startLineNo; // 1-based next line index in rawLines
    const blockLines = [];
    let blockIndent = null;
    for (let r = rawIdxStart; r < rawLines.length; r++) {
      const l = rawLines[r];
      if (!l.trim()) { blockLines.push(''); continue; }
      const ind = l.match(/^ */)[0].length;
      if (ind <= parentIndent) break;
      if (blockIndent === null) blockIndent = ind;
      blockLines.push(l.slice(Math.min(blockIndent, ind)));
    }
    // Advance pos past consumed lines
    const endLineNo = rawIdxStart + blockLines.length;
    while (pos < lines.length && lines[pos].lineNo <= endLineNo) pos++;
    while (blockLines.length && blockLines.at(-1) === '' && style.endsWith('-')) blockLines.pop();
    const joined = style.startsWith('>') ? blockLines.join(' ').replace(/  +/g, '\n') : blockLines.join('\n');
    return style.endsWith('-') ? joined : `${joined}\n`;
  }

  function parseBlock(minIndent, depth = 0) {
    if (depth > 64) throw new Error('YAML exceeds the 64-level nesting limit.');
    if (pos >= lines.length) return null;
    const first = lines[pos];
    if (first.text === '-' || first.text.startsWith('- ')) return parseSeq(first.indent, depth);
    if (splitYamlKeyVal(first.text)) return parseMap(first.indent, depth);
    pos++;
    return parseYamlScalar(first.text, first.lineNo);
  }

  function parseSeq(seqIndent, depth) {
    const arr = [];
    while (pos < lines.length) {
      const cur = lines[pos];
      if (cur.indent < seqIndent) break;
      if (cur.indent > seqIndent) throw new Error(`Unexpected indentation on line ${cur.lineNo}.`);
      if (!(cur.text === '-' || cur.text.startsWith('- '))) break;
      bump(cur.lineNo);
      const rest = cur.text.slice(1).trim();
      pos++;
      if (!rest) {
        if (pos < lines.length && lines[pos].indent > seqIndent) arr.push(parseBlock(lines[pos].indent, depth + 1));
        else arr.push(null);
      } else if (rest === '|' || rest === '|-' || rest === '>' || rest === '>-') {
        arr.push(readBlockScalar(seqIndent, rest, cur.lineNo));
      } else {
        const kv = splitYamlKeyVal(rest);
        if (kv) {
          const itemObj = {};
          const key = String(parseYamlScalar(kv[0], cur.lineNo));
          const valRaw = kv[1];
          const itemIndent = seqIndent + 2;
          if (!valRaw) {
            if (pos < lines.length && lines[pos].indent > itemIndent) itemObj[key] = parseBlock(lines[pos].indent, depth + 1);
            else itemObj[key] = null;
          } else if (valRaw === '|' || valRaw === '|-' || valRaw === '>' || valRaw === '>-') {
            itemObj[key] = readBlockScalar(itemIndent, valRaw, cur.lineNo);
          } else {
            itemObj[key] = parseYamlScalar(valRaw, cur.lineNo);
          }
          // Merge sibling keys aligned under itemIndent
          while (pos < lines.length && lines[pos].indent === itemIndent && splitYamlKeyVal(lines[pos].text)) {
            const sib = lines[pos];
            const skv = splitYamlKeyVal(sib.text);
            const sk = String(parseYamlScalar(skv[0], sib.lineNo));
            if (Object.hasOwn(itemObj, sk)) throw new Error(`Duplicate key "${sk}" on line ${sib.lineNo}.`);
            pos++;
            if (!skv[1]) {
              itemObj[sk] = pos < lines.length && lines[pos].indent > itemIndent ? parseBlock(lines[pos].indent, depth + 1) : null;
            } else if (['|', '|-', '>', '>-'].includes(skv[1])) {
              itemObj[sk] = readBlockScalar(itemIndent, skv[1], sib.lineNo);
            } else {
              itemObj[sk] = parseYamlScalar(skv[1], sib.lineNo);
            }
          }
          arr.push(itemObj);
        } else {
          arr.push(parseYamlScalar(rest, cur.lineNo));
        }
      }
    }
    return arr;
  }

  function parseMap(mapIndent, depth) {
    const obj = {};
    while (pos < lines.length) {
      const cur = lines[pos];
      if (cur.indent < mapIndent) break;
      if (cur.indent > mapIndent) throw new Error(`Unexpected indentation on line ${cur.lineNo}.`);
      const kv = splitYamlKeyVal(cur.text);
      if (!kv) throw new Error(`Expected "key: value" on line ${cur.lineNo}.`);
      bump(cur.lineNo);
      const key = String(parseYamlScalar(kv[0], cur.lineNo));
      if (Object.hasOwn(obj, key)) throw new Error(`Duplicate key "${key}" on line ${cur.lineNo}.`);
      const valRaw = kv[1];
      pos++;
      if (!valRaw) {
        if (pos < lines.length && (lines[pos].indent > mapIndent || (lines[pos].indent === mapIndent && (lines[pos].text === '-' || lines[pos].text.startsWith('- '))))) {
          obj[key] = parseBlock(lines[pos].indent, depth + 1);
        } else {
          obj[key] = null;
        }
      } else if (['|', '|-', '>', '>-'].includes(valRaw)) {
        obj[key] = readBlockScalar(mapIndent, valRaw, cur.lineNo);
      } else {
        obj[key] = parseYamlScalar(valRaw, cur.lineNo);
      }
    }
    return obj;
  }

  const rootVal = parseBlock(lines[0].indent, 0);
  if (pos < lines.length) throw new Error(`Unexpected content on line ${lines[pos].lineNo}.`);
  return rootVal;
}

export function yamlToJson(text, indent = 2) {
  const parsed = parseYaml(text);
  return JSON.stringify(parsed, null, indent);
}

function quoteYamlString(s) {
  if (s === '' || /^(?:true|false|null|~|yes|no|on|off)$/i.test(s) || /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s) || /^[\s\-?:,[\]{}#&*!|>'"%@`]|[\s:]$|: | #/.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

function serializeYaml(val, indentStep, depth = 0) {
  const pad = ' '.repeat(depth * indentStep);
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  if (typeof val === 'string') {
    if (val.includes('\n')) {
      const bodyPad = ' '.repeat((depth + 1) * indentStep);
      const chomp = val.endsWith('\n') ? '|' : '|-';
      const cleaned = val.endsWith('\n') ? val.slice(0, -1) : val;
      return `${chomp}\n${cleaned.split('\n').map((l) => (l ? bodyPad + l : '')).join('\n')}`;
    }
    return quoteYamlString(val);
  }
  if (Array.isArray(val)) {
    if (!val.length) return '[]';
    return val.map((item) => {
      if (item !== null && typeof item === 'object') {
        if (Array.isArray(item) && !item.length) return `${pad}- []`;
        if (!Array.isArray(item) && !Object.keys(item).length) return `${pad}- {}`;
        const nested = serializeYaml(item, indentStep, depth + 1);
        const stripped = nested.startsWith(' '.repeat((depth + 1) * indentStep))
          ? nested.slice((depth + 1) * indentStep)
          : nested;
        return `${pad}- ${stripped}`;
      }
      return `${pad}- ${serializeYaml(item, indentStep, depth + 1)}`;
    }).join('\n');
  }
  const entries = Object.entries(val);
  if (!entries.length) return '{}';
  return entries.map(([k, v]) => {
    const key = quoteYamlString(k);
    if (v !== null && typeof v === 'object') {
      if (Array.isArray(v) && !v.length) return `${pad}${key}: []`;
      if (!Array.isArray(v) && !Object.keys(v).length) return `${pad}${key}: {}`;
      return `${pad}${key}:\n${serializeYaml(v, indentStep, depth + 1)}`;
    }
    return `${pad}${key}: ${serializeYaml(v, indentStep, depth)}`;
  }).join('\n');
}

export function jsonToYaml(text, indent = 2) {
  const src = String(text ?? '');
  if (!src.trim()) throw new Error('Paste some JSON first.');
  if (src.length > MAX_YAML_TEXT) throw new Error(`JSON input exceeds the ${MAX_YAML_TEXT.toLocaleString('en-US')}-character limit.`);
  const parsed = parseConversionJson(src);
  return serializeYaml(parsed, indent, 0);
}

export function mount(id) { mountTool(id, defs); }
export const __test = { parseCsv, csvToJson, jsonToCsv, jsonlToJsonArray, jsonArrayToJsonl, parseYaml, yamlToJson, jsonToYaml };
