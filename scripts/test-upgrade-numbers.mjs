// Independent DOM interaction acceptance tests for all 76 numerical/education tools.
// Values are fixed, independently derived reference cases, not output snapshots.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';
import {tools} from '../assets/js/registry.js';
import * as calc from '../assets/js/tools/calculators.js';
import * as conv from '../assets/js/tools/converters.js';
import * as math from '../assets/js/tools/math.js';
import * as dates from '../assets/js/tools/datetime.js';
import * as student from '../assets/js/tools/student.js';
import * as planning from '../assets/js/tools/planning.js';

const engines=['calculators','converters','math','datetime','student','planning'];
const selected=tools.filter(t=>engines.includes(t.engine));
const cases = new Map();
function add(id, fields, button, expected, invalid) { cases.set(id,{fields,button,expected,invalid}); }
// Independent values and primary controls. Empty primary numeric input should
// produce a warning/error rather than retain a previously calculated value.
add('percentage-calculator',{'Percentage (X)':'12','Of number (Y)':'250'},'Calculate',/^3012% of 250$/,['Percentage (X)','']);
add('reverse-percentage-calculator',{'Final value':'80','Change rate (%)':'20','Known change':'decrease'},'Find original value',/100Original value/,['Change rate (%)','100']);
add('percentage-change',{'Starting value':'100','New value':'125'},'Calculate change',/\+25%Percentage change/,['Starting value','0']);
add('discount-calculator',{'Original price':'200','Discount %':'25','Extra discount %':'10','Tax %':'10'},'Calculate',/148\.50Final price/,['Extra discount %','-1']);
add('age-calculator',{'Date of birth':'2000-02-29','Age at date':'2023-02-28'},'Calculate age',/23y 0m 0dAge/,['Date of birth','2024-01-01']);
add('bmi-calculator',{'Height (cm)':'200','Weight (kg)':'80'},'Calculate BMI',/20\.0Your BMI.*Healthy weightCategory/,['Height (cm)','0']);
add('gst-calculator',{'Amount':'250','GST rate':'18'},'Calculate GST',/295\.00Total \(gross\)/,['Amount','0']);
add('emi-calculator',{'Loan amount':'12000','Annual interest rate %':'0','Tenure':'1'},'Calculate EMI',/1,000\.00Monthly EMI/,['Loan amount','0']);
add('tip-calculator',{'Bill amount':'80','Tip %':'25','Split between':'2'},'Calculate tip',/50\.00Per person/,['Split between','0']);
add('compound-interest-calculator',{'Principal':'1000','Annual nominal rate %':'10','Duration':'2','Compounding':'1'},'Calculate growth',/1,210\.00Final balance/,['Duration','0']);
add('simple-interest-calculator',{'Principal':'1000','Annual rate %':'5','Time':'2'},'Calculate interest',/100\.00Interest/,['Time','0']);
add('sip-calculator',{'Monthly investment':'800','Expected return % (p.a.)':'0','Duration (years)':'1','Annual step-up (%)':'0'},'Calculate SIP',/9,600\.00Maturity value/,['Monthly investment','0']);
add('ppf-calculator',{'Yearly deposit':'2000','Interest rate % (p.a.)':'10','Duration (years)':'2'},'Calculate PPF',/4,620\.00Projected balance/,['Duration (years)','0']);
add('fd-calculator',{'Deposit amount':'1000','Interest rate % (p.a.)':'5','Tenure (years)':'2','Compounding':'1'},'Calculate FD',/1,102\.50Maturity value/,['Deposit amount','0']);
add('income-tax-calculator',{'Gross salary (yearly)':'550001','Other income (yearly)':'0','Deductions (old regime)':'0','Deductions (new regime)':'0','Tax period':'2026'},'Calculate tax',/13,000\.21Old regime tax/,['Gross salary (yearly)','0']);
add('rd-calculator',{'Monthly deposit':'100','Interest rate % (p.a.)':'0','Tenure (years)':'1','Plus':'0'},'Calculate RD',/1,200\.00Maturity value/,['Monthly deposit','0']);
add('cagr-calculator',{'Starting value':'100','Ending value':'121','Time period (years)':'2'},'Calculate CAGR',/10%CAGR/,['Starting value','0']);
add('gratuity-calculator',{'Last monthly eligible wages (₹)':'1000000','Years of service':'20','Extra months':'0'},'Calculate gratuity',/₹2,000,000\.00/,['Years of service','2.5']);
add('lumpsum-calculator',{'One-time investment':'1000','Expected return % (p.a.)':'10','Duration (years)':'2'},'Calculate lumpsum',/1,210\.00Maturity value/,['One-time investment','']);
add('nps-calculator',{'Current age':'40','Retirement age':'41','Monthly contribution (₹)':'500','Current corpus (₹)':'1000','Expected return % (p.a.)':'0','Yearly contribution step-up %':'0','Corpus used for annuity %':'50','Expected annuity rate % (p.a.)':'12'},'Calculate NPS',/₹7,000\.00Projected NPS corpus.*₹35\.00Estimated monthly pension/,['Current age','41']);
add('epf-calculator',{'Monthly contribution wage base (₹)':'50000','Current age':'30','Retirement age':'31','Current EPF balance (₹)':'0','Salary growth % (p.a.)':'0','Expected EPF interest % (p.a.)':'0','Monthly EPS diversion cap (₹)':'2082.50'},'Calculate EPF',/₹119,010\.00Projected EPF balance.*₹24,990\.00Diverted to EPS/,['Monthly EPS diversion cap (₹)','-1']);
add('hra-calculator',{'Monthly basic + DA (₹)':'50000','Monthly HRA received (₹)':'40000','Monthly rent paid (₹)':'40000','City type':'metro-added','Tax period':'2026'},'Calculate HRA exemption',/300,000\.00Exempt HRA \(year\)/,['Monthly basic + DA (₹)','0']);
add('final-grade-calculator',{'Current grade (%)':'80','Target grade (%)':'85','Final exam weight (%)':'25','What-if exam score (%)':'100'},'Calculate final grade',/100\.00%Exam score needed.*85\.00%Overall/,['Final exam weight (%)','101']);
add('savings-goal-calculator',{'Target amount':'2500','Current savings':'500','Annual return (%)':'0','Months to goal':'10'},'Calculate savings goal',/200\.00Monthly savings needed/,['Months to goal','0']);
add('swp-calculator',{'Starting corpus':'1000','Monthly withdrawal':'400','Annual return (%)':'0','Projection months':'4'},'Calculate SWP',/1,000\.00Total withdrawn.*3Depleted in month/,['Monthly withdrawal','0']);
add('electricity-cost-calculator',{'Power (watts)':'500','Hours per day':'4','Days':'10','Price per kWh / unit':'5','Fixed charge for period':'10'},'Calculate electricity cost',/110\.00Estimated total/,['Hours per day','25']);
add('fuel-cost-calculator',{'Distance per trip (km)':'50','Mileage (km per litre)':'10','Fuel price per litre':'80','Number of trips':'2','People sharing':'4'},'Calculate fuel cost',/200\.00Cost per person/,['Mileage (km per litre)','0']);
add('loan-prepayment-calculator',{'Outstanding balance':'1000','Annual rate (%)':'0','Monthly payment':'100','Extra every month':'100','One-time prepayment':'0','Prepayment month':'1'},'Calculate prepayment',/5Time saved \(months\).*10Baseline months 5With prepayment months/,['Monthly payment','0']);
add('inflation-calculator',{'Amount':'100','Annual inflation (%)':'10','Years':'2'},'Calculate inflation',/121\.00Equivalent future cost/,['Years','-1']);
add('work-hours-calculator',{'Start time':'22:00','End time':'06:00','Unpaid break (minutes)':'30','Hourly rate (optional; use 0)':'20'},'Calculate work hours',/7h 30mPaid time.*150\.00Estimated gross pay/,['Unpaid break (minutes)','600']);
add('profit-margin-calculator',{'Total cost':'50','Selling price / revenue':'200'},'Calculate profit margin',/75\.00%Profit margin.*300\.00%Markup/,['Total cost','-1']);
add('budget-calculator',{'Monthly take-home income':'1200','Actual needs':'500','Actual wants':'200','Actual savings and extra debt':'100'},'Calculate budget',/600\.00Needs target.*400\.00Unallocated/,['Monthly take-home income','0']);
add('emergency-fund-calculator',{'Essential expenses per month':'1000','Target months':'3','Current emergency savings':'1000','Monthly contribution':'500'},'Calculate emergency fund',/3,000\.00Fund target.*4Months to reach goal/,['Target months','0']);
add('debt-to-income-calculator',{'Gross monthly income':'2500','Monthly debt payments':'500'},'Calculate debt ratio',/20\.00%Debt-to-income ratio/,['Gross monthly income','0']);
add('break-even-calculator',{'Fixed costs for period':'1100','Selling price per unit':'80','Variable cost per unit':'30'},'Calculate break-even',/22Break-even whole units.*1,760\.00Sales/,['Fixed costs for period','-1']);
add('mortgage-calculator',{'Home price':'12000','Down payment':'0','Interest rate (% / year)':'0','Loan term (years)':'1','Property tax / year':'120','Home insurance / year':'0','HOA fees / month':'10'},'Calculate mortgage',/\$1,020\.00Est\. monthly total/,['Loan term (years)','1.5']);
add('salary-calculator',{'Pay amount':'20','Pay period':'hourly','Hours per week':'40','Days per week':'5','Unpaid holidays / year':'0','Unpaid vacation days / year':'0'},'Calculate salary',/\$41,600\.00Annual \(unadjusted\)/,['Hours per week','0']);
for(const [id, v, from,to,expected] of [
 ['length-converter','2','metre','centimetre',/200 centimetre/],
 ['weight-converter','2','kilogram','gram',/2,000 gram/],
 ['temperature-converter','32','Fahrenheit','Celsius',/0 Celsius/],
 ['time-converter','2','hour','minute',/120 minute/],
 ['speed-converter','36','kilometres/hour','metres/second',/10 metres\/second/],
 ['data-storage-converter','2','gibibyte (GiB)','mebibyte (MiB)',/2,048 mebibyte/],
 ['area-converter','2','hectare','square metre',/20,000 square metre/],
 ['volume-converter','2','litre','millilitre',/2,000 millilitre/],
 ['pressure-converter','2','bar','kilopascal (kPa)',/200 kilopascal/],
 ['energy-converter','2','kilowatt-hour (kWh)','megajoule (MJ)',/7\.2 megajoule/],
 ['power-converter','2','kilowatt (kW)','watt (W)',/2,000 watt/],
 ['fuel-economy-converter','20','kilometres/litre (km/L)','litres/100 km (L/100 km)',/5 litres\/100 km/],
]) add(id,{Value:v,From:from,To:to},'Convert',expected,['Value','']);
add('roman-numeral-converter',{Value:'1994'},'Convert',/MCMXCIV/,['Value','4000']);
add('average-calculator',{'Your numbers':'2, 4, 8, 10'},'Calculate',/6(?:Mean|Average)/,['Your numbers','2, nope']);
add('binomial-probability-calculator',{'Trials (n)':'2','Success probability (0–1)':'0.5','Successes (k)':'1','Event':'exact'},'Calculate probability',/0\.5Probability 50%Percentage/,['Successes (k)','3']);
add('circle-calculator',{'Known measurement':'radius','Measurement value':'2','Central angle in degrees (optional)':'90'},'Calculate circle',/12\.56637061Circumference.*3\.14159265Sector area/,['Measurement value','0']);
add('quadratic-equation-solver',{'Coefficient a':'1','Coefficient b':'-7','Coefficient c':'12'},'Solve quadratic',/x1 ≈ 4.*x2 ≈ 3/s,['Coefficient a','0']);
add('permutation-combination-calculator',{'Total distinct items n':'5','Items chosen r':'2'},'Calculate counting',/Combination C\(5, 2\) = 10/,['Items chosen r','6']);
add('prime-factorization-calculator',{'Positive whole number':'42'},'Analyze number',/2.*3.*7/s,['Positive whole number','0']);
add('right-triangle-calculator',{'Known sides':'legs','First leg a':'5','Second leg b or hypotenuse c':'12'},'Calculate right triangle',/13Hypotenuse c.*30Area/,['First leg a','0']);
add('aspect-ratio-calculator',{'Original width (pixels)':'1600','Original height (pixels)':'900','Scale using':'width','New dimension (pixels, optional)':'800'},'Calculate aspect ratio',/16:9.*450/s,['Original width (pixels)','0']);
add('pixels-to-inches-converter',{'Conversion direction':'pixels','Value (pixels or inches)':'600','Pixels per inch (PPI)':'200'},'Convert pixels and inches',/3Inches 7\.62Centimetres/,['Pixels per inch (PPI)','0']);
add('ratio-calculator',{a:'18',b:'12','c (optional): a : b = c : x':'9'},'Simplify / solve',/3\s*:\s*2/,['a','0']);
add('gcd-lcm-calculator',{'Numbers (2–100 non-zero integers)':'12, 18'},'Calculate GCD & LCM',/6GCD.*36LCM/,['Numbers (2–100 non-zero integers)','0']);
add('weighted-average-calculator',{'Value, weight — one pair per line':'10,1\n20,3'},'Calculate weighted average',/17\.5Weighted average/,['Value, weight — one pair per line','10,0']);
add('date-difference',{'Start date':'2024-01-01','End date':'2024-01-11','Non-working weekdays':'sat_sun'},'Calculate difference',/10Total days.*8Business days/,['Start date','']);
add('date-add-calculator',{'Start date':'2024-01-31','Amount':'1','Unit':'months','Direction':'add'},'Calculate',/2024-02-29ISO/,['Amount','0']);
add('time-zone-converter',{'Date':'2024-01-01','Time':'12:00','From zone':'Asia/Kolkata','To zone':'UTC'},'Convert',/2024-01-01T06:30 UTCAs UTC/,['Source zone override (optional)','Not/AZone']);
add('business-day-calculator',{'Start date':'2024-01-05','Working days to add (negative to subtract)':'1','Holidays (YYYY-MM-DD)':'2024-01-08'},'Add / subtract working days',/2024-01-09Resulting date/,['Start date','']);
add('iso-week-calculator',{'Date':'2021-01-01'},'Calculate ISO week',/2020-W53ISO week/,['Date','']);
add('pomodoro-timer',{'Focus (min)':'2'},'Reset',/02:00/,['Focus (min)','121']);
add('scientific-calculator',{'Expression':'2^3 + sqrt(49)'},'Calculate',/15Result/,['Expression','1/0']);
add('decimal-to-fraction',{'Decimal':'0.375'},'Convert decimal to fraction',/3\/8/,['Decimal','no']);
add('fraction-calculator',{'First fraction':'1/2','Second fraction':'1/4'},'Calculate',/3\/4Result/,['Second fraction','1/0']);
add('time-duration-calculator',{'Row 1 hours':'1','Row 1 minutes':'30','Row 2 hours':'2','Row 2 minutes':'45'},'Calculate total',/04:15:00Total/,['Row 1 minutes','60']);
add('cgpa-calculator',{'Value to convert':'8'},'Convert',/76(?:\.00)?%/,['Value to convert','11']);
add('attendance-calculator',{'Classes held so far':'40','Classes attended':'30','Target attendance %':'75'},'Calculate attendance',/75\.00%Current attendance 0Classes you can miss/,['Classes attended','41']);
add('download-time-calculator',{'File size':'2','File size unit':'GB','Connection speed (Mbps)':'80','Effective throughput (%)':'50'},'Calculate transfer time',/400Estimated transfer time \(seconds\)/,['Connection speed (Mbps)','0']);
add('uncompressed-image-size-calculator',{'Width (pixels)':'10','Height (pixels)':'20','Channels':'3','Bits per channel':'8'},'Calculate image data size',/600Ideal packed pixel data \(bytes\)/,['Width (pixels)','0']);

assert.deepEqual([...cases.keys()].sort(),selected.map(t=>t.id).sort(),'every assigned registry tool requires an explicit meaningful case');
const errors=[], virtualConsole=new VirtualConsole();
virtualConsole.on('jsdomError',e=>errors.push(String(e)));
function control(app,label) {
 const l=[...app.querySelectorAll('label')].find(el=>el.textContent===label && el.htmlFor && app.querySelector('#'+el.htmlFor));
 const el=l ? app.querySelector('#'+l.htmlFor) : [...app.querySelectorAll('input,select,textarea')].find(el=>el.getAttribute('aria-label')===label);
 assert.ok(el,'missing control: '+label); return el;
}
function fill(app,label,value) { const el=control(app,label); el.value=value; assert.equal(el.value,value,'setting '+label); el.dispatchEvent(new window.Event('input',{bubbles:true})); el.dispatchEvent(new window.Event('change',{bubbles:true})); }
function click(app,label) { const b=[...app.querySelectorAll('button')].find(el=>el.textContent.trim()===label);assert.ok(b,'missing button '+label); b.click(); }
const output=app=>[...app.querySelectorAll('.stat-card,.result-body:not(:has(.placeholder)),.pomo-clock')].map(el=>el.textContent).join(' ');
let failures=[];
for (const t of selected) {
 const dom=new JSDOM(readFileSync(new URL('../tools/'+t.id+'/index.html',import.meta.url),'utf8'),{url:'https://i-have-tools.vercel.app/tools/'+t.id+'/',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole});
 globalThis.window=dom.window; globalThis.document=dom.window.document; globalThis.location=dom.window.location; globalThis.history=dom.window.history; globalThis.localStorage=dom.window.localStorage;
 Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,writable:true,configurable:true});
 try {
   const app=document.querySelector('#tool-app'), test=cases.get(t.id);
   const module=await import('../assets/js/tools/'+t.engine+'.js');
   module.mount(t.id);
   assert.equal(app.querySelectorAll('.error-banner').length,0);
   for(const [label,value] of Object.entries(test.fields))fill(app,label,value);
   click(app,test.button);
   assert.match(output(app),test.expected,t.id+' result, shown: '+output(app).slice(0,400));
   assert.ok(!app.querySelector('.status-line.error'),t.id+' valid input error: '+app.querySelector('.status-line.error')?.textContent);
   if(t.id==='income-tax-calculator'){
     assert.match(app.textContent,/TY 2026–27/);
     fill(app,'Tax period','2025'); assert.equal(app.querySelectorAll('.stat-card').length,0);
     click(app,test.button); assert.match(output(app),test.expected); assert.match(app.textContent,/FY 2025–26/);
   }
   if(t.id==='hra-calculator'){
     fill(app,'Tax period','2025'); assert.equal(app.querySelectorAll('.stat-card').length,0,'stale result after changing tax period');
     click(app,test.button); assert.match(output(app),/240,000\.00Exempt HRA \(year\)/);
   }
   if(t.id==='pomodoro-timer'){
     click(app,'Start'); await new Promise(r=>setTimeout(r,1250)); click(app,'Pause');
     assert.match(app.querySelector('.pomo-clock').textContent,/^01:5[89]$/,'real elapsed-wall-clock countdown');
     click(app,'Next phase'); assert.match(app.querySelector('.pomo-clock').textContent,/^05:00$/);
     click(app,'Focus');
   }
   if(test.invalid){
     fill(app,...test.invalid); click(app,test.button);
     assert.ok(app.querySelector('.status-line.error,.status-line.warning'),t.id+' invalid input did not give clear feedback');
   }
   console.log('PASS '+t.id);
 }catch(e){failures.push([t.id,e.message]); console.error('FAIL '+t.id+': '+e.message);}
 finally{window.dispatchEvent(new window.Event('pagehide'));dom.window.close();}
}
// Independent pure-function edge regressions. Unlike DOM smoke tests, these
// compare specific values, high-precision cases and deliberate invalid input.
assert.equal(calc.pctOf(1e308,1),1e306);
assert.throws(()=>calc.pctWhat(1,0));
assert.throws(()=>calc.discountCalc(100,[-5]));
assert.equal(calc.discountCalc(100,[0]).final,100);
assert.equal(calc.gratuityCalc({monthlySalary:1000000,years:20}).amount,2000000);
assert.equal(calc.incomeTaxIndia({grossSalary:550000}).oldRegime.total,0);
assert.deepEqual(calc.incomeTaxIndia({grossSalary:1575000,taxPeriod:'2025'}),calc.incomeTaxIndia({grossSalary:1575000,taxPeriod:'2026'}));
assert.throws(()=>calc.incomeTaxIndia({grossSalary:550001,taxPeriod:'2030'}),/supported tax period/);
assert.ok(Math.abs(calc.incomeTaxIndia({grossSalary:550001}).oldRegime.total-13000.208)<1e-8);
assert.equal(calc.epfCalc({monthlyBasicDa:50000,years:1,annualSalaryGrowthPct:0,annualInterestPct:0,epsMonthlyCap:2082.5}).balance,119010);
assert.throws(()=>calc.epfCalc({monthlyBasicDa:50000,years:1,epsMonthlyCap:Infinity}));
assert.equal(calc.mortgageCalc({homePrice:12000,annualRate:1e-14,years:1}).yearlySchedule.at(-1).endingBalance,0);
assert.ok(Math.abs(calc.mortgageCalc({homePrice:12000,annualRate:1e-14,years:1}).monthlyPI-1000)<1e-8);
assert.equal(calc.mortgageCalc({homePrice:100000,annualRate:40,years:50}).yearlySchedule.at(-1).endingBalance,0);
assert.throws(()=>calc.salaryConvert({amount:20,hoursPerWeek:168,daysPerWeek:1}));
assert.throws(()=>calc.bmiCalc({ft:5,inch:14,lb:120}));
assert.equal(math.averageStats([1e12,0.00001,-1e12]).sum,0.00001);
assert.equal(math.weightedAverage('1000000000000,1\n0.00001,1\n-1000000000000,1').weightedSum,0.00001);
assert.equal(conv.convert(0,'Kelvin','Celsius','temperature'),-273.15);
assert.throws(()=>conv.convert(-1,'Kelvin','Celsius','temperature'));
assert.equal(dates.dateAddISO('2024-01-31',1,'months','add'),'2024-02-29');
assert.equal(dates.localDateISO(dates.dateAdd('2024-01-31',1,'months','add')),'2024-02-29');
assert.throws(()=>dates.convertTimeZone({dateStr:'2024-03-10',timeStr:'02:30',fromTz:'America/New_York',toTz:'UTC'}),/does not exist/);
assert.throws(()=>dates.convertTimeZone({dateStr:'2024-11-03',timeStr:'01:30',fromTz:'America/New_York',toTz:'UTC'}),/occurs twice/);
assert.equal(student.fractionCalc('-1/2','/','1/3').result,'-3/2');
assert.equal(student.decimalToFraction('0.000125').denominator,'8000');
assert.equal(planning.imageStorage('1','1','1','1').packedBytes,1);
assert.equal(planning.transferEstimate('2','GB','80','50').seconds,400);
console.log('PASS targeted pure-function assertions');
console.log('Numerical/education UI results: '+(selected.length-failures.length)+'/'+selected.length+'; unexpected jsdom errors: '+errors.length);
if(failures.length||errors.length){console.error(failures,errors);process.exitCode=1;}

// Optional second pass in an actual browser. Serves the generated HTML and
// source modules on an ephemeral loopback origin, never modifies production.
if(process.env.CHROMIUM_PATH) {
 const {chromium}=await import('playwright-core');
 const {createServer}=await import('node:http');
 const {readFile,stat}=await import('node:fs/promises');
 const {resolve,sep,extname}=await import('node:path');
 const {fileURLToPath}=await import('node:url');
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
 const server=createServer(async(req,res)=>{
   try{
     const url=new URL(req.url,'http://localhost');
     let file=resolve(root,'.'+decodeURIComponent(url.pathname));
     if(file!==root&&!file.startsWith(root+sep))throw Error('outside document root');
     if((await stat(file)).isDirectory())file=resolve(file,'index.html');
     res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(await readFile(file));
   }catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser,passed=0;const browserFailures=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox',...(process.env.CHROMIUM_SINGLE_PROCESS==='1'?['--single-process','--no-zygote']:[])]});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',timezoneId:'Asia/Kolkata'});
  const page=await context.newPage();
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(String(e)));
  const rootApp=page.locator('#tool-app');
  for(const t of selected){
   try{
    const test=cases.get(t.id);
    const res=await page.goto('http://127.0.0.1:'+server.address().port+'/tools/'+t.id+'/',{waitUntil:'domcontentloaded',timeout:10000});
    assert.equal(res.status(),200);await page.waitForSelector('#tool-app > *',{timeout:10000});
    assert.equal(await rootApp.locator('.error-banner').count(),0);
    const set=async(label,value)=>{
      // Find the exact current label association, then use genuine browser
      // control interaction rather than invoking the engine from evaluate.
      const id=await rootApp.evaluate((app,label)=>{
        const l=[...app.querySelectorAll('label')].find(el=>el.textContent===label&&el.htmlFor&&document.getElementById(el.htmlFor));
        const field=l?document.getElementById(l.htmlFor):[...app.querySelectorAll('input,select,textarea')].find(el=>el.getAttribute('aria-label')===label);
        if(!field)throw Error('Missing control '+label);
        return {id:field.id,aria:field.getAttribute('aria-label'),tag:field.tagName};
      },label);
      const field=id.id?rootApp.locator('[id="'+id.id+'"]'):rootApp.locator('[aria-label="'+id.aria+'"]');
      if(id.tag==='SELECT')await field.selectOption(value,{timeout:3000});else{await field.fill(value,{timeout:3000});await field.dispatchEvent('change');}
    };
    for(const [label,val] of Object.entries(test.fields))await set(label,val);
    await rootApp.getByRole('button',{name:test.button,exact:true}).click({timeout:3000});
    const out=await rootApp.locator('.stat-card,.result-body:not(:has(.placeholder)),.pomo-clock').allTextContents();
    assert.match(out.join(' '),test.expected,t.id+' shown result '+out.join(' ').slice(0,250));
    assert.equal(await rootApp.locator('.status-line.error').count(),0);
    if(t.id==='income-tax-calculator'){
     await set('Tax period','2025'); assert.equal(await rootApp.locator('.stat-card').count(),0);
     await rootApp.getByRole('button',{name:test.button,exact:true}).click();
     assert.match((await rootApp.locator('.stat-card').allTextContents()).join(' '),test.expected);
    }
    if(t.id==='hra-calculator'){
     await set('Tax period','2025');assert.equal(await rootApp.locator('.stat-card').count(),0);
     await rootApp.getByRole('button',{name:test.button,exact:true}).click();
     assert.match((await rootApp.locator('.stat-card').allTextContents()).join(' '),/240,000\.00Exempt HRA \(year\)/);
    }
    if(t.id==='pomodoro-timer'){
     await rootApp.getByRole('button',{name:'Start',exact:true}).click();await page.waitForTimeout(1250);
     await rootApp.getByRole('button',{name:'Pause',exact:true}).click();
     assert.match(await rootApp.locator('.pomo-clock').textContent(),/^01:5[89]$/);
     await rootApp.getByRole('button',{name:'Next phase',exact:true}).click();
     assert.equal(await rootApp.locator('.pomo-clock').textContent(),'05:00');
     await rootApp.getByRole('button',{name:'Focus',exact:true}).click();
    }
    if(test.invalid){
     await set(...test.invalid);
     await rootApp.getByRole('button',{name:test.button,exact:true}).click({timeout:3000});
     assert.ok(await rootApp.locator('.status-line.error,.status-line.warning').count());
    }
    passed++;console.log('CHROMIUM PASS '+t.id);
   }catch(e){browserFailures.push([t.id,e.message]);console.error('CHROMIUM FAIL '+t.id+' '+e.message);}
  }
  console.log('Chromium: '+passed+'/'+selected.length+' tool interactions; page errors: '+pageErrors.length);
  if(browserFailures.length||pageErrors.length){console.error(browserFailures,pageErrors);process.exitCode=1;}
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
