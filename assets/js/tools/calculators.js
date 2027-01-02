// =============================================================================
// iHaveTools — Calculators engine + UIs
// percentage-calculator, percentage-change, discount-calculator, age-calculator,
// bmi-calculator, gst-calculator, emi-calculator, tip-calculator,
// compound-interest-calculator, simple-interest-calculator, sip-calculator,
// ppf-calculator, fd-calculator, income-tax-calculator, rd-calculator,
// cagr-calculator, gratuity-calculator, lumpsum-calculator, nps-calculator,
// epf-calculator, hra-calculator
// Shareable calculators offer an opt-in link containing the entered values.
// =============================================================================
import { h, field, input, textarea, select, switchChip, segControl, btn, actionsRow, resultPanel, statusLine, statsGrid, table, fmtNumber, mountTool, shareState, downloadButton } from '../ui.js';
import { DAY_MS, parseCalendarDate, localDateISO, dateISO, addMonthsUTC } from '../calendar.js';

const num = (el) => el.validity?.badInput || !String(el.value).trim() ? NaN : Number(String(el.value).replace(/,/g, ''));
const optionalNum = (el, fallback = 0) => !el.validity?.badInput && !String(el.value).trim() ? fallback : num(el);
const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const isFin = (n) => Number.isFinite(n);

/* ═══════════════════════════ Pure calculations ═══════════════════════════ */
function finitePercentResult(value) {
  if (!Number.isFinite(value)) throw new Error('Result is outside the supported numeric range.');
  return value;
}
export function pctOf(a, b) {
  if (![a,b].every(Number.isFinite)) throw new Error('Enter two finite numbers.');
  return finitePercentResult((Math.abs(a) > Math.abs(b) ? a / 100 * b : b / 100 * a));
}
export function pctWhat(a, b) {
  if (![a,b].every(Number.isFinite)) throw new Error('Enter two finite numbers.');
  if (b === 0) throw new Error('The second number cannot be zero when asking “what percent”.');
  return finitePercentResult((a / b) * 100);
}
export function pctChange(from, to) {
  if (from === 0) throw new Error('Percentage change is undefined when the starting value is zero — use an absolute difference instead.');
  if (![from,to].every(Number.isFinite)) throw new Error('Enter two finite numbers.');
  const difference = to - from;
  return finitePercentResult((Number.isFinite(difference) ? difference / Math.abs(from) : to / Math.abs(from) - Math.sign(from)) * 100);
}
export function reversePercentage(finalValue, rate, direction) {
  if (!Number.isFinite(finalValue) || finalValue < 0 || finalValue > 1e12) throw new Error('Final value must be between 0 and 1 trillion.');
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000) throw new Error('Rate must be between 0 and 1,000%.');
  if (!['increase','decrease'].includes(direction)) throw new Error('Choose increase or decrease.');
  if (direction === 'decrease' && rate >= 100) throw new Error('Decrease must be less than 100%; at 100% the original is not uniquely recoverable.');
  const multiplier=direction==='increase' ? 1+rate/100 : (100-rate)/100;
  const original=finalValue/multiplier;
  if (!Number.isFinite(original) || original > 1e15) throw new Error('Original value exceeds the supported limit of 1 quadrillion.');
  return {original,multiplier,difference:finalValue-original};
}
export function discountCalc(price, pcts, taxPct = 0) {
  if (!Number.isFinite(price) || price < 0 || price > 1e12) throw new Error('Original price must be between 0 and 1 trillion.');
  if (!Array.isArray(pcts) || !pcts.length || pcts.length > 100 || pcts.some(v => !Number.isFinite(v) || v < 0 || v > 100)) throw new Error('Discounts must be between 0% and 100%.');
  if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 1000) throw new Error('Tax rate must be between 0% and 1,000%.');
  let p = price;
  const steps = [];
  for (const pct of pcts) {
    const cut = (p * pct) / 100;
    p -= cut;
    steps.push({ pct, cut, after: p });
  }
  const saved = price - p;
  const tax = (p * taxPct) / 100;
  return { steps, saved, afterDiscount: p, tax, final: p + tax };
}
export function ageCalc(dobStr, atStr, leapRule = 'feb28') {
  const birth = parseCalendarDate(dobStr), at = parseCalendarDate(atStr || localDateISO(new Date()));
  if (birth > at) throw new Error('The date of birth must be before or equal to the reference date.');
  if (!['feb28','mar1'].includes(leapRule)) throw new Error('Choose a valid leap-day birthday rule.');
  const bd = new Date(birth), reference = new Date(at);
  const birthdayIn = (year) => {
    const month=bd.getUTCMonth(), day=bd.getUTCDate();
    if (month===1 && day===29 && new Date(Date.UTC(year,2,0)).getUTCDate()===28) return Date.UTC(year, leapRule==='mar1' ? 2 : 1, leapRule==='mar1' ? 1 : 28);
    return Date.UTC(year,month,day);
  };
  const y=reference.getUTCFullYear(); let years=y-bd.getUTCFullYear();
  if (birthdayIn(y)>at) years--;
  const anniversary=birthdayIn(bd.getUTCFullYear()+years); let months=0;
  while (months<11 && addMonthsUTC(anniversary,months+1)<=at) months++;
  const days=(at-addMonthsUTC(anniversary,months))/DAY_MS;
  let next=birthdayIn(y); if(next<at) next=birthdayIn(y+1);
  const totalDays=(at-birth)/DAY_MS;
  return {years,months,days,totalDays,weeks:Math.floor(totalDays/7),hours:totalDays*24,daysToBirthday:(next-at)/DAY_MS,birthdayToday:next===at,nextBirthday:dateISO(next)};
}

export function bmiCalc({ cm = null, ft = null, inch = null, kg = null, lb = null }) {
  let hMeters, kgWeight;
  if (cm != null) hMeters = cm / 100;
  else {
    if (ft != null && (!Number.isFinite(ft) || ft < 0 || !Number.isInteger(ft))) throw new Error('Enter non-negative whole feet.');
    if (inch != null && (!Number.isFinite(inch) || inch < 0 || inch >= 12)) throw new Error('Inches must be at least 0 and less than 12.');
    hMeters = ((ft || 0) * 12 + (inch || 0)) * 0.0254;
  }
  if (kg != null) kgWeight = kg;
  else kgWeight = (lb || 0) * 0.45359237;
  if (!(hMeters > 0.5) || !(hMeters < 2.8)) throw new Error('Enter a plausible height (between about 50 cm and 2.8 m).');
  if (!(kgWeight > 10) || !(kgWeight < 700)) throw new Error('Enter a plausible weight.');
  const bmi = kgWeight / (hMeters * hMeters);
  let category, cls;
  if (bmi < 18.5) { category = 'Underweight'; cls = 'warn'; }
  else if (bmi < 25) { category = 'Healthy weight'; cls = 'good'; }
  else if (bmi < 30) { category = 'Overweight'; cls = 'warn'; }
  else { category = 'Obesity'; cls = 'bad'; }
  const healthyMin = 18.5 * hMeters * hMeters;
  const healthyMax = 25 * hMeters * hMeters; // exclusive upper threshold
  return { bmi: Math.round(bmi * 10) / 10, rawBmi: bmi, category, cls, healthyMin, healthyMax };
}
export function gstCalc({ amount, rate, mode }) {
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e12) throw new Error('Enter an amount greater than zero and at most 1 trillion.');
  if (!(rate >= 0 && rate <= 100)) throw new Error('The GST rate must be between 0 and 100.');
  if (!['add', 'remove'].includes(mode)) throw new Error('Choose a valid GST calculation mode.');
  let net, gst;
  if (mode === 'add') { net = amount; gst = (amount * rate) / 100; }
  else { net = (amount * 100) / (100 + rate); gst = amount - net; }
  return { net, gst, gross: net + gst, cgst: gst / 2, sgst: gst / 2 };
}
export function emiCalc(principal, annualRatePct, months) {
  if (!Number.isFinite(principal) || principal <= 0 || principal > 1e12) throw new Error('Loan amount must be greater than zero and at most 1 trillion.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Annual interest rate must be between 0 and 100%.');
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new Error('Tenure must be a whole number of months between 1 and 1200.');
  const r = annualRatePct / 1200;
  const emi = r === 0 ? principal / months : principal * r / -Math.expm1(-months * Math.log1p(r));
  const total = emi * months;
  // Remaining balance is computed from the remaining payments rather than
  // forward recurrence, which magnifies rounding error at long/high rates.
  const logRate = Math.log1p(r);
  const balanceAt = m => r === 0 ? principal * (months - m) / months : principal * (-Math.expm1(-(months - m) * logRate)) / (-Math.expm1(-months * logRate));
  const years = [], schedule = [];
  let previous = principal;
  for (let m = 1; m <= months; m++) {
    const balance = balanceAt(m);
    const principalPart = Math.max(0, previous - balance);
    const interest = previous * r;
    schedule.push({ month: m, payment: emi, principal: principalPart, interest, balance });
    if (m % 12 === 0 || m === months) {
      years.push({ year: Math.ceil(m / 12), paid: emi * m, interestTotal: emi * m - (principal - balance), balance });
    }
    previous = balance;
  }
  return { emi, total, totalInterest: total - principal, years, schedule };
}
/** Compare two fixed-rate loans with the same principal; deltas are B minus A. */
export function compareEmiScenarios(principal, rateA, monthsA, rateB, monthsB) {
  const a = emiCalc(principal, rateA, monthsA);
  const b = emiCalc(principal, rateB, monthsB);
  return { a, b, monthlyDifference: b.emi - a.emi, interestDifference: b.totalInterest - a.totalInterest, repaymentDifference: b.total - a.total };
}
export function tipCalc(bill, tipPct, people, { roundTip = false, roundTotal = false } = {}) {
  if (!Number.isFinite(bill) || bill < 0 || bill > 1e12) throw new Error('Bill amount must be between 0 and 1 trillion.');
  if (!(tipPct >= 0 && tipPct <= 500)) throw new Error('Tip percentage must be between 0 and 500.');
  if (!Number.isInteger(people) || people < 1 || people > 10000) throw new Error('People must be a whole number from 1 to 10000.');
  let tip = (bill * tipPct) / 100;
  if (roundTip) tip = Math.ceil(tip);
  let total = bill + tip;
  if (roundTotal) { total = Math.ceil(total); tip = total - bill; }
  return { tip, total, perPerson: total / people, tipPerPerson: tip / people };
}
export function compoundInterest({ principal, annualRatePct, years, perYear = 12, monthlyContribution = 0, contributionTiming = 'end' }) {
  if (!Number.isFinite(principal) || principal < 0 || principal > 1e12) throw new Error('Principal must be between 0 and 1 trillion.');
  if (!Number.isFinite(monthlyContribution) || monthlyContribution < 0 || monthlyContribution > 1e12) throw new Error('Monthly contribution must be between 0 and 1 trillion.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Annual rate must be between 0 and 100%.');
  const months = Math.round(years * 12);
  if (!Number.isFinite(years) || months < 1 || months > 1200 || Math.abs(years * 12 - months) > 1e-8) throw new Error('Duration must be a whole number of months, between 1 month and 100 years.');
  if (![1, 2, 4, 12, 52, 365].includes(perYear)) throw new Error('Unsupported compounding frequency.');
  if (!['begin','end'].includes(contributionTiming)) throw new Error('Choose a valid contribution timing.');
  // Equivalent monthly growth from the nominal rate and selected frequency.
  // Contributions occur every month, regardless of compounding frequency.
  const monthlyGrowth = Math.expm1(Math.log1p(annualRatePct / 100 / perYear) * perYear / 12);
  let balance = principal, contributed = principal; const schedule = [];
  for (let m = 1; m <= months; m++) {
    if (contributionTiming === 'begin') { balance += monthlyContribution; contributed += monthlyContribution; }
    balance *= 1 + monthlyGrowth;
    if (contributionTiming === 'end') { balance += monthlyContribution; contributed += monthlyContribution; }
    if (m % 12 === 0 || m === months) schedule.push({ year: m / 12, balance, contributed, interest: balance - contributed });
  }
  if (!Number.isFinite(balance)) throw new Error('Result is too large to calculate.');
  return { finalBalance: balance, totalContributed: contributed, totalInterest: balance - contributed, schedule };
}
export function sipCalc({ monthly, annualRatePct, years, stepUpPct = 0 }) {
  if (!(monthly > 0)) throw new Error('Monthly investment must be greater than zero.');
  if (!(years > 0)) throw new Error('Duration must be greater than zero.');
  if (!(annualRatePct >= 0)) throw new Error('Expected return cannot be negative.');
  const i = annualRatePct / 12 / 100;
  const n = Math.round(years * 12);
  if (!Number.isFinite(years) || n < 1 || n > 1200 || Math.abs(years * 12 - n) > 1e-8) throw new Error('Duration must be a whole number of months between 1 and 1200.');
  if (!Number.isFinite(monthly) || monthly > 1e12 || !Number.isFinite(annualRatePct) || annualRatePct > 100) throw new Error('Use a monthly amount up to 1 trillion and a return of at most 100%.');
  if (!Number.isFinite(stepUpPct) || stepUpPct < 0 || stepUpPct > 100) throw new Error('Annual step-up must be between 0% and 100%.');
  let balance = 0, invested = 0, contribution = monthly;
  const schedule = [];
  for (let m = 1; m <= n; m++) {
    if (m > 1 && (m - 1) % 12 === 0) contribution *= 1 + stepUpPct / 100;
    invested += contribution;
    balance = (balance + contribution) * (1 + i); // start-of-month contribution
    if (!Number.isFinite(balance) || !Number.isFinite(invested)) throw new Error('Result is too large to calculate.');
    if (m % 12 === 0 || m === n) {
      schedule.push({ year: Math.ceil(m / 12), invested, balance, gain: balance - invested });
    }
  }
  return { invested, maturity: balance, gain: balance - invested, months: n, schedule };
}

export function ppfCalc({ yearlyDeposit, annualRatePct = 7.1, years = 15, openingBalance = 0, timing = 'annual' }) {
  if (!Number.isFinite(yearlyDeposit) || yearlyDeposit < 0 || yearlyDeposit > 1e12) throw new Error('Yearly deposit must be between zero and 1 trillion.');
  if (!Number.isFinite(openingBalance) || openingBalance < 0 || openingBalance > 1e12) throw new Error('Opening balance must be between zero and 1 trillion.');
  if (yearlyDeposit === 0 && openingBalance === 0) throw new Error('Enter a yearly deposit or an opening balance.');
  if (!Number.isInteger(years) || years < 1 || years > 50) throw new Error('Duration must be a whole number of years between 1 and 50.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Interest rate must be between 0% and 100%.');
  if (!['annual', 'monthly-early', 'monthly-late'].includes(timing)) throw new Error('Choose a valid deposit timing.');
  const r = annualRatePct / 100;
  let balance = openingBalance;
  const schedule = [];
  for (let y = 1; y <= years; y++) {
    let interest = 0;
    if (timing === 'annual') {
      balance += yearlyDeposit;
      interest = balance * r;
    } else {
      const monthly = yearlyDeposit / 12;
      for (let m = 0; m < 12; m++) {
        if (timing === 'monthly-early') balance += monthly;
        interest += balance * r / 12;
        if (timing === 'monthly-late') balance += monthly;
      }
    }
    balance += interest;
    if (!Number.isFinite(balance)) throw new Error('Result is too large to calculate.');
    schedule.push({ year: y, deposit: yearlyDeposit, interest, balance });
  }
  const invested = yearlyDeposit * years;
  return { invested, openingBalance, maturity: balance, totalInterest: balance - openingBalance - invested, schedule, overLimit: yearlyDeposit > 150000, belowMinimum: yearlyDeposit < 500 };
}

export function fdCalc({ principal, annualRatePct, years, perYear = 4 }) {
  if (!Number.isFinite(principal) || principal <= 0 || principal > 1e12) throw new Error('Deposit amount must be greater than zero and at most 1 trillion.');
  if (!Number.isFinite(years) || years <= 0 || years > 100) throw new Error('Tenure must be greater than zero and at most 100 years.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Interest rate must be between 0% and 100%.');
  if (![1, 2, 4, 12].includes(perYear)) throw new Error('Unsupported compounding frequency.');
  const logPeriod = Math.log1p(annualRatePct / 100 / perYear);
  const interest = principal * Math.expm1(logPeriod * perYear * years);
  const maturity = principal + interest;
  const effectiveYield = 100 * Math.expm1(logPeriod * perYear);
  if (![maturity, interest, effectiveYield].every(Number.isFinite)) throw new Error('Result is too large to calculate.');
  return { maturity, interest, effectiveYield };
}

export function rdCalc({ monthly, annualRatePct, months }) {
  if (!Number.isFinite(monthly) || monthly <= 0 || monthly > 1e12) throw new Error('Monthly deposit must be greater than zero and at most 1 trillion.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Interest rate must be between 0% and 100%.');
  if (!Number.isInteger(months) || months < 3 || months > 1200 || months % 3 !== 0) throw new Error('RD tenure must be in whole quarters from 3 to 1200 months — interest compounds quarterly.');
  // Standard RD closed form with quarterly compounding (deposit at the
  // start of each month): A = P × [((1+i)^n − 1) / (1 − (1+i)^(−1/3))],
  // where i = R/400 is the quarterly rate and n = number of quarters.
  const i = annualRatePct / 400;
  const logPeriod = Math.log1p(i);
  const valueAt = (m) => (i === 0 ? monthly * m : monthly * (Math.expm1(logPeriod * m / 3) / -Math.expm1(-logPeriod / 3)));
  const maturity = valueAt(months);
  const deposited = monthly * months;
  const schedule = [];
  for (let m = 12; m <= months; m += 12) {
    const value = valueAt(m);
    schedule.push({ months: m, deposited: monthly * m, value, interest: value - monthly * m });
  }
  if (months % 12 !== 0) schedule.push({ months, deposited, value: maturity, interest: maturity - deposited });
  return { deposited, maturity, interest: maturity - deposited, months, schedule };
}

export function cagrCalc({ startValue, endValue, years }) {
  if (!Number.isFinite(startValue) || startValue <= 0 || startValue > 1e12) throw new Error('Starting value must be greater than zero and at most 1 trillion.');
  if (!Number.isFinite(endValue) || endValue < 0 || endValue > 1e12) throw new Error('Ending value must be between zero and 1 trillion.');
  if (!Number.isFinite(years) || years <= 0 || years > 100) throw new Error('Time period must be greater than zero and at most 100 years.');
  const growthMultiple = endValue / startValue;
  const cagrPct = endValue === 0 ? -100 : Math.expm1((Math.log(endValue) - Math.log(startValue)) / years) * 100;
  const absoluteReturnPct = (growthMultiple - 1) * 100;
  if (![growthMultiple, cagrPct, absoluteReturnPct].every(Number.isFinite)) throw new Error('Result is outside the supported numeric range.');
  return { cagrPct, growthMultiple, absoluteReturnPct, gain: endValue - startValue };
}

export function gratuityCalc({ monthlySalary, years, months = 0 }) {
  if (!Number.isFinite(monthlySalary) || monthlySalary <= 0 || monthlySalary > 1e12) throw new Error('Enter last drawn eligible monthly wages greater than zero and at most 1 trillion.');
  if (!Number.isInteger(years) || years < 0 || years > 100 || !Number.isInteger(months) || months < 0 || months > 11) throw new Error('Enter service as whole years (0–100) plus 0–11 whole months.');
  if (years === 0 && months === 0) throw new Error('Service duration must be greater than zero.');
  // Regular monthly-rated employees: Code on Social Security, 2020, s.53.
  // Enter eligible wages as defined by law, not gross pay. The Ministry of
  // Labour's Nov 2026 FAQs confirm that the ₹20 lakh statutory cap remains.
  const roundedYears = years + (months > 6 ? 1 : 0);
  const formulaAmount = (15 / 26) * monthlySalary * roundedYears;
  const cap = 2000000, amount = Math.min(cap, formulaAmount);
  const totalYears = years + months / 12;
  return { amount, formulaAmount, cap, capped: formulaAmount > cap, roundedYears, totalYears, eligible: totalYears >= 5 };
}

export function npsCalc({ currentAge, retirementAge = 60, monthlyContribution, annualReturnPct, annualStepUpPct = 0, currentCorpus = 0, annuityPct = 40, annuityRatePct = 7 } = {}) {
  if (!Number.isInteger(currentAge) || currentAge < 18 || currentAge > 74) throw new Error('Enter your current age between 18 and 74.');
  if (!Number.isInteger(retirementAge) || retirementAge <= currentAge || retirementAge > 75) throw new Error('Retirement age must be after your current age and no later than 75 for this projection.');
  if (![monthlyContribution,currentCorpus].every(v => Number.isFinite(v) && v >= 0 && v <= 1e12) || (monthlyContribution === 0 && currentCorpus === 0)) throw new Error('Enter a monthly contribution or your current NPS corpus.');
  if (!(annualReturnPct >= 0 && annualReturnPct <= 30)) throw new Error('Expected return must be between 0% and 30%.');
  if (!(annualStepUpPct >= 0 && annualStepUpPct <= 50)) throw new Error('Annual contribution step-up must be between 0% and 50%.');
  if (!(annuityPct >= 0 && annuityPct <= 100)) throw new Error('The annuity share must be between 0% and 100% of the corpus.');
  if (!(annuityRatePct >= 0 && annuityRatePct <= 20)) throw new Error('Expected annuity rate must be between 0% and 20%.');

  const years = retirementAge - currentAge;
  const months = years * 12;
  const i = annualReturnPct / 1200;
  let balance = currentCorpus;
  let newContributions = 0;
  const schedule = [];
  for (let m = 1; m <= months; m++) {
    const yearIndex = Math.floor((m - 1) / 12);
    const contribution = monthlyContribution * Math.pow(1 + annualStepUpPct / 100, yearIndex);
    // Contribution at the start of each month, matching this site's SIP timing.
    balance = (balance + contribution) * (1 + i);
    newContributions += contribution;
    if (m % 12 === 0) {
      schedule.push({
        age: currentAge + m / 12,
        contributed: currentCorpus + newContributions,
        balance,
        gains: balance - currentCorpus - newContributions,
      });
    }
  }
  const corpus = balance;
  const annuityCorpus = corpus * annuityPct / 100;
  return {
    years,
    months,
    startingCorpus: currentCorpus,
    newContributions,
    corpus,
    gains: corpus - currentCorpus - newContributions,
    annuityCorpus,
    lumpSum: corpus - annuityCorpus,
    monthlyPension: annuityCorpus * annuityRatePct / 100 / 12,
    schedule,
  };
}

export function epfCalc({ monthlyBasicDa, years, annualSalaryGrowthPct = 5, annualInterestPct = 8.25, currentBalance = 0, employeePct = 12, employerPct = 12, epsMonthlyCap = 1250 } = {}) {
  if (!Number.isFinite(monthlyBasicDa) || monthlyBasicDa <= 0 || monthlyBasicDa > 1e12) throw new Error('Enter your monthly basic salary plus DA.');
  if (!Number.isInteger(years) || years < 1 || years > 50) throw new Error('Enter a whole contribution period between 1 and 50 years.');
  if (!Number.isFinite(currentBalance) || currentBalance < 0 || currentBalance > 1e12) throw new Error('Current EPF balance must be between 0 and 1 trillion.');
  if (!(annualSalaryGrowthPct >= 0 && annualSalaryGrowthPct <= 30)) throw new Error('Salary growth must be between 0% and 30% a year.');
  if (!(annualInterestPct >= 0 && annualInterestPct <= 20)) throw new Error('EPF interest must be between 0% and 20%.');
  if (!(employeePct >= 0 && employeePct <= 100) || !(employerPct >= 0 && employerPct <= 100)) throw new Error('Contribution percentages must be between 0% and 100%.');
  if (!Number.isFinite(epsMonthlyCap) || epsMonthlyCap < 0 || epsMonthlyCap > 1000000) throw new Error('The EPS cap must be between zero and 1,000,000.');

  let balance = currentBalance;
  let employeeContribution = 0;
  let employerEpfContribution = 0;
  let epsContribution = 0;
  let totalInterest = 0;
  let accruedInterest = 0;
  const schedule = [];
  const months = years * 12;
  for (let m = 1; m <= months; m++) {
    const yearIndex = Math.floor((m - 1) / 12);
    const salary = monthlyBasicDa * Math.pow(1 + annualSalaryGrowthPct / 100, yearIndex);
    const employee = salary * employeePct / 100;
    const employerTotal = salary * employerPct / 100;
    const eps = Math.min(employerTotal, salary * 8.33 / 100, epsMonthlyCap);
    const employerEpf = employerTotal - eps;

    // Approximation of EPF's annual crediting: interest is calculated on
    // monthly running balances during the year and credited at year end.
    accruedInterest += balance * (annualInterestPct / 1200);
    balance += employee + employerEpf;
    employeeContribution += employee;
    employerEpfContribution += employerEpf;
    epsContribution += eps;

    if (m % 12 === 0) {
      balance += accruedInterest;
      totalInterest += accruedInterest;
      accruedInterest = 0;
      schedule.push({
        year: m / 12,
        employeeContribution,
        employerEpfContribution,
        interestCredited: totalInterest,
        balance,
      });
    }
  }
  return { balance, currentBalance, employeeContribution, employerEpfContribution, epsContribution, totalInterest, schedule };
}

export function hraCalc({ salaryBasicDaAnnual, hraReceivedAnnual, rentPaidAnnual, metro = false } = {}) {
  if (!Number.isFinite(salaryBasicDaAnnual) || salaryBasicDaAnnual <= 0 || salaryBasicDaAnnual > 1e12) throw new Error('Enter annual basic salary plus DA.');
  if (![hraReceivedAnnual,rentPaidAnnual].every(v => Number.isFinite(v) && v >= 0 && v <= 1e12)) throw new Error('HRA and rent cannot be negative.');
  const limits = {
    actualHra: hraReceivedAnnual,
    rentOverTenPercent: Math.max(0, rentPaidAnnual - salaryBasicDaAnnual * 0.10),
    salaryCap: salaryBasicDaAnnual * (metro ? 0.50 : 0.40),
  };
  const exempt = Math.min(limits.actualHra, limits.rentOverTenPercent, limits.salaryCap);
  const limitingFactor = Object.entries(limits).find(([, value]) => value === exempt)?.[0] || 'actualHra';
  return { ...limits, exempt, taxable: Math.max(0, hraReceivedAnnual - exempt), limitingFactor };
}

function slabTax(income, slabs) {
  // slabs: [[upperLimit, rate], ...] with last limit Infinity
  let tax = 0, prev = 0;
  const rows = [];
  for (const [limit, rate] of slabs) {
    if (income <= prev) break;
    const inSlab = Math.min(income, limit) - prev;
    if (inSlab > 0 && rate > 0) rows.push({ from: prev, to: Math.min(income, limit), rate: rate * 100, tax: inSlab * rate });
    tax += inSlab * rate;
    prev = limit;
  }
  return { tax, rows };
}
function surchargeRate(taxable, regime) {
  if (taxable > 50000000) return regime === 'old' ? 0.37 : 0.25;
  if (taxable > 20000000) return 0.25;
  if (taxable > 10000000) return 0.15;
  if (taxable > 5000000) return 0.10;
  return 0;
}
function taxWithSurcharge(income, slabs, regime) {
  const slab = slabTax(income, slabs).tax;
  let tax = slab;
  if (regime === 'new') {
    if (income <= 1200000) tax -= Math.min(tax, 60000);
    else tax = Math.min(tax, income - 1200000);
  } else if (income <= 500000) tax -= Math.min(tax, 12500);
  const rate = surchargeRate(income, regime);
  if (!rate) return { tax, surcharge: 0 };
  const threshold = income > 50000000 && regime === 'old' ? 50000000 : income > 20000000 ? 20000000 : income > 10000000 ? 10000000 : 5000000;
  const previous = taxWithSurcharge(threshold, slabs, regime);
  const total = Math.min(tax * (1 + rate), previous.tax + previous.surcharge + income - threshold);
  return { tax, surcharge: Math.max(0, total - tax) };
}
/** Resident-individual ordinary slab-rate estimates for FY25-26 (AY26-27)
 * and TY26-27. Finance Act 2026 retains the same ordinary slabs; Income-tax
 * Act 2025 ss.19, 156 and 202 correspond to standard deduction, rebate and
 * new-regime rates. Detailed deductions, special incomes and statutory final
 * rounding are excluded. Period is required to be one of these two years.
 */
export function incomeTaxIndia({ grossSalary = 0, otherIncome = 0, deductionsOld = 0, deductionsNew = 0, ageGroup = 'below60', taxPeriod = '2025' } = {}) {
  if (!['2025','2026'].includes(taxPeriod)) throw new Error('Choose a supported tax period.');
  if ([grossSalary, otherIncome, deductionsOld, deductionsNew].some(v => !Number.isFinite(v) || v < 0 || v > 1e12)) throw new Error('Each income and deduction must be between zero and 1 trillion.');
  if (!['below60','60to79','80plus'].includes(ageGroup)) throw new Error('Choose a valid age group.');
  const gross = grossSalary + otherIncome;
  if (!(gross > 0)) throw new Error('Enter your salary or other income first.');

  // ── New regime (s.115BAC(1A) / s.202, ordinary slabs unchanged) ──
  const stdNew = Math.min(grossSalary, 75000);
  const taxableNew = Math.max(0, gross - stdNew - deductionsNew);
  const newSlabs = [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]];
  const n = slabTax(taxableNew, newSlabs);
  let taxNew = n.tax;
  const rebateNew = taxableNew <= 1200000 ? Math.min(taxNew, 60000) : 0;
  taxNew -= rebateNew;
  // Marginal relief: just above ₹12L, tax cannot exceed the income above ₹12L.
  if (taxableNew > 1200000) taxNew = Math.min(taxNew, taxableNew - 1200000);
  const surNew = taxWithSurcharge(taxableNew, newSlabs, 'new').surcharge;
  const cessNew = (taxNew + surNew) * 0.04;
  const totalNew = taxNew + surNew + cessNew;

  // ── Old regime ──
  const stdOld = Math.min(grossSalary, 50000);
  const taxableOld = Math.max(0, gross - stdOld - deductionsOld);
  const exempt = ageGroup === '80plus' ? 500000 : ageGroup === '60to79' ? 300000 : 250000;
  const oldSlabs = [[exempt, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]].filter((s, i, a) => i === 0 || s[0] > a[i - 1][0]);
  const o = slabTax(taxableOld, oldSlabs);
  let taxOld = o.tax;
  const rebateOld = taxableOld <= 500000 ? Math.min(taxOld, 12500) : 0;
  taxOld -= rebateOld;
  // Section 87A's marginal relief on normal slab-rate income applies only to
  // the new regime (115BAC(1A)). Above ₹5L, the old-regime rebate ceases;
  // surcharge marginal relief at higher thresholds is handled separately.
  const surOld = taxWithSurcharge(taxableOld, oldSlabs, 'old').surcharge;
  const cessOld = (taxOld + surOld) * 0.04;
  const totalOld = taxOld + surOld + cessOld;

  const pack = (taxable, rows, slab, rebate, surcharge, cess, total, marginalRelief = 0) => ({
    taxable, rows, slabTax: slab, rebate, marginalRelief, surcharge, cess, total,
    effectiveRate: gross > 0 ? (total / gross) * 100 : 0,
  });
  return {
    gross,
    newRegime: pack(taxableNew, n.rows, n.tax, rebateNew, surNew, cessNew, totalNew, Math.max(0, n.tax - rebateNew - taxNew)),
    oldRegime: pack(taxableOld, o.rows, o.tax, rebateOld, surOld, cessOld, totalOld),
    better: totalNew <= totalOld ? 'new' : 'old',
    saving: Math.abs(totalNew - totalOld),
  };
}

export function simpleInterest({ principal, annualRatePct, time, unit = 'years' }) {
  if (!Number.isFinite(principal) || principal <= 0 || principal > 1e12) throw new Error('Principal must be greater than zero and at most 1 trillion.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new Error('Annual rate must be between 0% and 100%.');
  if (!['years', 'months', 'days'].includes(unit)) throw new Error('Choose years, months or days.');
  const years = unit === 'years' ? time : unit === 'months' ? time / 12 : time / 365;
  if (!Number.isFinite(years) || years <= 0 || years > 100) throw new Error('Time must be greater than zero and at most 100 years.');
  const interest = (principal * annualRatePct * years) / 100;
  return { interest, total: principal + interest, years };
}

/* ═══════════════════════════ UI definitions ═══════════════════════════ */
function clearOnEdit(root, status, ...results) {
  const clear = () => { results.forEach(el => el.replaceChildren()); status.set('Inputs changed. Calculate again.', 'info'); };
  root.addEventListener('input', clear); root.addEventListener('change', clear);
  root.querySelectorAll('.seg-row button').forEach(button => button.addEventListener('click', clear));
}

// Batch-6 planning engines. Monetary values use the user's chosen currency.
function bounded(value, min, max, label) {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`${label} must be between ${min} and ${max}.`);
}
export function finalGradeCalc(current, target, weight, exam) {
  for (const [v, label] of [[current, 'Current grade'], [target, 'Target grade'], [weight, 'Final weight'], [exam, 'Exam score']]) bounded(v, 0, 100, label);
  const w = weight / 100, base = current * (1 - w);
  return { required: w === 0 ? null : (target - base) / w, overall: base + exam * w, minimum: base, maximum: base + 100 * w, targetMetWithoutExam: w === 0 && current >= target };
}
/** Disjoint completed components with weights as percentages of the whole course. */
export function completedGradeComponents(text) {
  const lines = String(text).split(/\r?\n/).filter(line => line.trim());
  if (!lines.length || lines.length > 50) throw new Error('Enter 1 to 50 completed components.');
  let totalUnits=0, weighted=0;
  for (const [i,line] of lines.entries()) {
    const m = /^\s*(\d{1,3}(?:\.\d{1,6})?)\s*,\s*(\d{1,3}(?:\.\d{1,6})?)\s*$/.exec(line);
    if (!m) throw new Error(`Line ${i+1}: enter score, weight using numbers with up to 6 decimal places.`);
    const score=Number(m[1]), weight=Number(m[2]);
    if (score > 100 || weight <= 0 || weight > 100) throw new Error(`Line ${i+1}: score must be 0–100 and weight must be greater than 0 and at most 100.`);
    const units=Math.round(weight*1000000);totalUnits+=units;weighted+=score*units;
  }
  if (totalUnits > 100000000) throw new Error('Completed weights cannot exceed 100% of the course.');
  return {average:weighted/totalUnits, completedWeight:totalUnits/1000000, remainingWeight:(100000000-totalUnits)/1000000, count:lines.length};
}
export function savingsGoalCalc(goal, initial, annualRate, months) {
  bounded(goal, 0, 1e12, 'Goal'); bounded(initial, 0, 1e12, 'Current savings'); bounded(annualRate, 0, 100, 'Annual return');
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new Error('Months must be a whole number from 1 to 1200.');
  const r = annualRate / 1200, growthFactor = Math.expm1(months * Math.log1p(r)), factor = 1 + growthFactor;
  const annuityFactor = r === 0 ? months : growthFactor / r;
  const payment = Math.max(0, (goal - initial * factor) / annuityFactor);
  const final = initial * factor + payment * annuityFactor;
  return { payment, final, contributed: payment * months, growth: final - initial - payment * months };
}
export function swpCalc(initial, withdrawal, annualRate, months) {
  bounded(initial, 0, 1e12, 'Starting corpus'); bounded(withdrawal, 0.01, 1e12, 'Monthly withdrawal'); bounded(annualRate, 0, 100, 'Annual return');
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new Error('Months must be a whole number from 1 to 1200.');
  let balance = initial, withdrawn = 0, growth = 0, depletedMonth = initial === 0 ? 0 : null, lastWithdrawal = 0;
  for (let i = 1; i <= months && balance > 0; i++) {
    const interest = balance * annualRate / 1200; growth += interest; balance += interest;
    const roundingTolerance = Number.EPSILON * Math.max(balance, withdrawal) * 8;
    lastWithdrawal = balance <= withdrawal + roundingTolerance ? balance : withdrawal;
    balance -= lastWithdrawal; withdrawn += lastWithdrawal;
    if (balance <= 0) { balance = 0; depletedMonth = i; }
  }
  return { balance, withdrawn, growth, depletedMonth, lastWithdrawal };
}
export function electricityCostCalc(watts, hours, days, rate, fixed) {
  bounded(watts, 0, 1e7, 'Power'); bounded(hours, 0, 24, 'Hours per day'); bounded(days, 1, 366, 'Days'); bounded(rate, 0, 1e6, 'Unit rate'); bounded(fixed, 0, 1e12, 'Fixed charge');
  const units = watts * hours * days / 1000;
  return { units, energyCost: units * rate, total: units * rate + fixed };
}
export function fuelCostCalc(distance, mileage, price, trips, people) {
  bounded(distance, 0, 1e9, 'Distance'); bounded(mileage, 0.001, 1e6, 'Mileage'); bounded(price, 0, 1e6, 'Fuel price');
  if (!Number.isInteger(trips) || trips < 1 || trips > 10000 || !Number.isInteger(people) || people < 1 || people > 10000) throw new Error('Trips and people must be whole numbers between 1 and 10000.');
  const totalDistance = distance * trips, litres = totalDistance / mileage, total = litres * price;
  return { totalDistance, litres, total, perPerson: total / people };
}

// Batch-8: deterministic estimates, not lender or payroll statements.
export function loanPrepaymentCalc(principal, annualRate, payment, extra, lump, lumpMonth) {
  bounded(principal, 0.01, 1e12, 'Outstanding balance'); bounded(annualRate, 0, 100, 'Annual rate');
  bounded(payment, 0.01, 1e12, 'Monthly payment'); bounded(extra, 0, 1e12, 'Extra monthly payment'); bounded(lump, 0, 1e12, 'Lump sum');
  if (!Number.isInteger(lumpMonth) || lumpMonth < 1 || lumpMonth > 1200) throw new Error('Lump sum month must be a whole number from 1 to 1200.');
  const rate = annualRate / 1200;
  if (payment <= principal * rate) throw new Error('Monthly payment must exceed the first month of interest for the baseline loan.');
  const simulate = (accelerated) => {
    let balance = principal, interest = 0, paid = 0, lumpApplied = 0, extraApplied = 0;
    const schedule = [];
    for (let month = 1; month <= 1200; month++) {
      const charge = balance * rate; interest += charge; balance += charge;
      const regular = Math.min(balance, payment); balance -= regular;
      const extraPayment = accelerated ? Math.min(balance, extra) : 0; balance -= extraPayment; extraApplied += extraPayment;
      const lumpPayment = accelerated && month === lumpMonth ? Math.min(balance, lump) : 0; balance -= lumpPayment; lumpApplied += lumpPayment;
      // Include tiny floating-point residue in the final regular payment.
      const residue = balance <= Number.EPSILON * principal * 8 ? balance : 0;
      balance -= residue;
      const regularPaid = regular + residue;
      paid += regularPaid + extraPayment + lumpPayment;
      schedule.push({ month, interest: charge, regular: regularPaid, extra: extraPayment, lump: lumpPayment, balance });
      if (balance === 0) return { months: month, interest, paid, lumpApplied, extraApplied, schedule };
    }
    throw new Error('Loan takes over 1,200 months to repay under these assumptions.');
  };
  const baseline = simulate(false), accelerated = simulate(true);
  return { baseline, accelerated, interestSaved: baseline.interest - accelerated.interest, monthsSaved: baseline.months - accelerated.months };
}
export function inflationCalc(amount, rate, years) {
  bounded(amount, 0, 1e12, 'Amount'); bounded(rate, -50, 100, 'Annual inflation'); bounded(years, 0, 100, 'Years');
  const logFactor = years * Math.log1p(rate / 100);
  const factor = Math.exp(logFactor);
  return { futureCost: amount * factor, purchasingPower: amount / factor, increase: amount * Math.expm1(logFactor) };
}
export function inflationTimeline(amount, rate, years) {
  inflationCalc(amount, rate, years); // Validate even when years is zero.
  const points = Array.from({ length: Math.floor(years) + 1 }, (_, year) => year);
  if (!Number.isInteger(years)) points.push(years);
  return points.map(year => ({ year, ...inflationCalc(amount, rate, year) }));
}
export function workHoursCalc(start, end, breakMinutes, hourlyRate) {
  const minutes = (time) => { const m = /^(\d{2}):(\d{2})$/.exec(time); if (!m || +m[1] > 23 || +m[2] > 59) throw new Error('Enter valid start and end times.'); return +m[1] * 60 + +m[2]; };
  const a = minutes(start), b = minutes(end), gross = b < a ? b + 1440 - a : b - a;
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > gross) throw new Error('Break minutes must be a whole number no greater than the shift duration.');
  bounded(hourlyRate, 0, 1e9, 'Hourly rate'); const net = gross - breakMinutes;
  return { grossMinutes: gross, netMinutes: net, decimalHours: net / 60, pay: net / 60 * hourlyRate, overnight: b < a };
}
export function profitMarginCalc(cost, revenue) {
  bounded(cost, 0, 1e12, 'Cost'); bounded(revenue, 0, 1e12, 'Selling price');
  const profit = revenue - cost;
  return { profit, margin: revenue === 0 ? null : profit / revenue * 100, markup: cost === 0 ? null : profit / cost * 100 };
}

export function budget503020(income, needs, wants, savings) {
  bounded(income, 0.01, 1e12, 'Monthly take-home income');
  for (const [value, name] of [[needs,'Needs'],[wants,'Wants'],[savings,'Savings and debt repayment']]) bounded(value, 0, 1e12, name);
  return { needsTarget: income * 0.5, wantsTarget: income * 0.3, savingsTarget: income * 0.2, remaining: income - needs - wants - savings, total: needs + wants + savings };
}
export function emergencyFund(monthly, months, saved, contribution) {
  bounded(monthly, 0, 1e12, 'Monthly essential expenses'); bounded(months, 1, 120, 'Target months');
  bounded(saved, 0, 1e12, 'Current emergency savings'); bounded(contribution, 0, 1e12, 'Monthly contribution');
  const target = monthly * months, gap = Math.max(0, target - saved);
  const raw = gap / contribution, nearest = Math.round(raw);
  const monthsToGoal = gap === 0 ? 0 : contribution === 0 ? null : Math.abs(raw - nearest) <= Math.min(1e-7, Number.EPSILON * Math.max(1, raw) * 8) ? nearest : Math.ceil(raw);
  if (monthsToGoal !== null && !Number.isSafeInteger(monthsToGoal)) throw new Error('Time to goal exceeds the supported limit.');
  return { target, gap, surplus: Math.max(0, saved - target), monthsToGoal };
}
export function debtToIncome(income, debts) {
  bounded(income, 0.01, 1e12, 'Gross monthly income'); bounded(debts, 0, 1e12, 'Monthly debt payments');
  return { ratio: debts / income * 100, incomeAfterDebts: income - debts };
}
export function breakEven(fixed, price, variable) {
  bounded(fixed, 0, 1e12, 'Fixed costs'); bounded(price, 0, 1e12, 'Selling price'); bounded(variable, 0, 1e12, 'Variable cost');
  const contribution = price - variable;
  if (contribution <= 0) return { contribution, units: null, revenue: null };
  const raw = fixed / contribution;
  if (!Number.isFinite(raw) || raw > 1e9) throw new Error('Break-even exceeds the supported limit of 1 billion units.');
  const nearest = Math.round(raw), tolerance = Math.min(1e-7, Number.EPSILON * Math.max(1, raw) * 8);
  const units = Math.abs(raw - nearest) <= tolerance ? nearest : Math.ceil(raw);
  return { contribution, units, revenue: units * price };
}

const defs = {
  'budget-calculator'(root) {
    const income = input({ type: 'number', step: 'any', value: '50000' }), needs = input({ type: 'number', step: 'any', value: '24000' }), wants = input({ type: 'number', step: 'any', value: '16000' }), savings = input({ type: 'number', step: 'any', value: '8000' });
    const grid = statsGrid(), status = statusLine(''), detail = h('div', {});
    const run = () => { try { const r = budget503020(num(income),num(needs),num(wants),num(savings));
      grid.set([{ label: 'Needs target (50%)', value: money(r.needsTarget) }, { label: 'Wants target (30%)', value: money(r.wantsTarget) }, { label: 'Savings target (20%)', value: money(r.savingsTarget) }, { label: 'Unallocated / overspend', value: money(r.remaining), kind: r.remaining < 0 ? 'bad' : 'good' }]);
      detail.replaceChildren(table({ headers:['Category','Target','Actual','Actual minus target'], rows: [['Needs',r.needsTarget,num(needs)],['Wants',r.wantsTarget,num(wants)],['Savings and extra debt',r.savingsTarget,num(savings)]].map(([label,target,actual])=>[label,money(target),money(actual),money(actual-target)]) }));
      status.set('Use monthly take-home income. Minimum debt payments can be needs; extra debt repayment may be in savings. Avoid counting the same payment twice. This is a guideline, not financial advice.', 'info');
    } catch (e) { grid.replaceChildren(); detail.replaceChildren(); status.set(e.message,'error'); } };
    root.append(h('div',{class:'field-row'},field({label:'Monthly take-home income',control:income}),field({label:'Actual needs',control:needs}),field({label:'Actual wants',control:wants}),field({label:'Actual savings and extra debt',control:savings})),actionsRow(btn({label:'Calculate budget',icon:'calculator',onClick:run})),grid,detail,status);
    clearOnEdit(root, status, grid,detail);
    shareState(root,[['income',income],['needs',needs],['wants',wants],['savings',savings]],run);
  },
  'emergency-fund-calculator'(root) {
    const monthly=input({type:'number',step:'any',value:'25000'}), months=input({type:'number',step:'any',value:'6'}), saved=input({type:'number',step:'any',value:'50000'}), contribution=input({type:'number',step:'any',value:'10000'});
    const grid=statsGrid(), status=statusLine('');
    const run=()=>{ try { const r=emergencyFund(num(monthly),num(months),num(saved),num(contribution)); grid.set([{label:'Fund target',value:money(r.target)},{label:'Still needed',value:money(r.gap),kind:'good'},{label:'Above target',value:money(r.surplus)},{label:'Months to reach goal',value:r.monthsToGoal === null ? 'Not reachable at zero contribution' : String(r.monthsToGoal)}]); status.set('Uses essential expenses and fixed end-of-month contributions; excludes interest, inflation, withdrawals and unexpected changes. Choose a target appropriate to your circumstances.', 'info'); } catch(e){grid.replaceChildren(); status.set(e.message,'error');} };
    root.append(h('div',{class:'field-row'},field({label:'Essential expenses per month',control:monthly}),field({label:'Target months',control:months}),field({label:'Current emergency savings',control:saved}),field({label:'Monthly contribution',control:contribution})),actionsRow(btn({label:'Calculate emergency fund',icon:'calculator',onClick:run})),grid,status);
    clearOnEdit(root, status, grid);
    shareState(root,[['monthly',monthly],['months',months],['saved',saved],['contribution',contribution]],run);
  },
  'debt-to-income-calculator'(root) {
    const income=input({type:'number',step:'any',value:'100000'}),debts=input({type:'number',step:'any',value:'35000'}),grid=statsGrid(),status=statusLine('');
    const run=()=>{try {const r=debtToIncome(num(income),num(debts));grid.set([{label:'Debt-to-income ratio',value:`${r.ratio.toFixed(2)}%`},{label:'Income less debt payments',value:money(r.incomeAfterDebts)}]);status.set('Based on gross monthly income, before tax. Include relevant minimum monthly debt payments yourself. This is not disposable income, a lender decision or an eligibility guarantee.', 'info');}catch(e){grid.replaceChildren();status.set(e.message,'error');}};
    root.append(h('div',{class:'field-row'},field({label:'Gross monthly income',control:income}),field({label:'Monthly debt payments',control:debts})),actionsRow(btn({label:'Calculate debt ratio',icon:'calculator',onClick:run})),grid,status);
    clearOnEdit(root, status, grid);
    shareState(root,[['income',income],['debts',debts]],run);
  },
  'break-even-calculator'(root) {
    const fixed=input({type:'number',step:'any',value:'10000'}),price=input({type:'number',step:'any',value:'100'}),variable=input({type:'number',step:'any',value:'60'}),grid=statsGrid(),status=statusLine('');
    const run=()=>{try{const r=breakEven(num(fixed),num(price),num(variable));grid.set([{label:'Contribution per unit',value:money(r.contribution)},{label:'Break-even whole units',value:r.units === null ? (num(fixed) === 0 && r.contribution === 0 ? 'Every sales volume breaks even' : num(fixed) === 0 ? 'Zero units only' : 'Not attainable') : r.units.toLocaleString('en-US')},{label:'Sales at break-even units',value:r.revenue === null ? 'Not applicable' : money(r.revenue)}]);status.set(r.units === null ? 'Price must exceed variable cost to cover fixed costs through sales. With zero fixed costs and zero contribution every sales volume breaks even; negative contribution loses money on positive sales.' : 'Uses a constant selling price and variable cost per unit. Rounded up to whole units; taxes and any omitted costs are excluded.',r.units === null ? 'warning' : 'info');}catch(e){grid.replaceChildren();status.set(e.message,'error');}};
    root.append(h('div',{class:'field-row'},field({label:'Fixed costs for period',control:fixed}),field({label:'Selling price per unit',control:price}),field({label:'Variable cost per unit',control:variable})),actionsRow(btn({label:'Calculate break-even',icon:'calculator',onClick:run})),grid,status);
    clearOnEdit(root, status, grid);
    shareState(root,[['fixed',fixed],['price',price],['variable',variable]],run);
  },

  'reverse-percentage-calculator'(root) {
    const finalValue=input({type:'number',step:'any',min:0,max:1e12,value:'120'}), rate=input({type:'number',step:'any',min:0,max:1000,value:'20'}), direction=select({value:'increase',options:[{v:'increase',t:'After an increase'},{v:'decrease',t:'After a decrease'}]});
    const grid=statsGrid(),formula=h('p',{class:'hint'}),status=statusLine('');
    const invalidate=()=>{grid.replaceChildren();formula.textContent='';status.set('Inputs changed. Calculate again.');};
    [finalValue,rate].forEach(el=>el.addEventListener('input',invalidate));direction.addEventListener('change',invalidate);
    const show=n=>Number(n.toPrecision(12)).toString();
    const run=()=>{grid.replaceChildren();formula.textContent='';try{const amount=num(finalValue),pct=num(rate),r=reversePercentage(amount,pct,direction.value);grid.set([{label:'Original value (approx.)',value:show(r.original),kind:'good'},{label:'Change (approx.)',value:show(r.difference)},{label:'Multiplier',value:show(r.multiplier)}]);formula.textContent=`Original = ${show(amount)} ÷ (1 ${direction.value==='increase'?'+':'−'} ${show(pct)} ÷ 100) ≈ ${show(r.original)}`;status.set('Approximate result; check rounding and the original terms.','success');}catch(e){status.set(e.message,'error');}};
    root.append(h('div',{class:'field-row'},field({label:'Final value',control:finalValue}),field({label:'Change rate (%)',control:rate}),field({label:'Known change',control:direction})),actionsRow(btn({label:'Find original value',onClick:run})),grid,formula,status);
  },

  'percentage-calculator'(root) {
    const mode = segControl({ options: [{ v: 'of', t: 'X% of Y' }, { v: 'what', t: 'X is what % of Y' }, { v: 'change', t: '% change' }], value: 'of', ariaLabel: 'Calculation type' });
    const labelA = h('label', { text: 'Percentage (X)', for: 'pa' });
    const labelB = h('label', { text: 'Of number (Y)', for: 'pb' });
    const a = input({ type: 'number', step: 'any', id: 'pa', placeholder: 'e.g. 15' });
    const b = input({ type: 'number', step: 'any', id: 'pb', placeholder: 'e.g. 200' });
    const grid = statsGrid();
    const status = statusLine('');
    const formula = h('p', { class: 'hint', style: 'margin-top:8px' });
    const applyMode = () => {
      const m = mode.getValue();
      labelA.textContent = m === 'of' ? 'Percentage (X)' : m === 'what' ? 'Part (X)' : 'Starting value';
      labelB.textContent = m === 'of' ? 'Of number (Y)' : m === 'what' ? 'Whole (Y)' : 'New value';
      grid.replaceChildren();
      formula.textContent = '';
      status.set('');
    };
    mode.querySelectorAll('button').forEach((bt) => bt.addEventListener('click', () => setTimeout(applyMode, 0)));
    const clearResult = () => { grid.replaceChildren(); formula.textContent = ''; status.set('Inputs changed. Calculate again.'); };
    [a,b].forEach(el => el.addEventListener('input', clearResult));
    const run = () => {
      grid.replaceChildren(); formula.textContent = '';
      const x = num(a), y = num(b);
      if (!isFin(x) || !isFin(y)) { status.set('Enter both numbers.', 'warning'); grid.replaceChildren(); return; }
      const m = mode.getValue();
      try {
        if (m === 'of') {
          const r = pctOf(x, y);
          grid.set([{ label: `${fmtNumber(x)}% of ${fmtNumber(y)}`, value: fmtNumber(r), kind: 'good' }]);
          formula.textContent = `Formula: (${fmtNumber(x)} ÷ 100) × ${fmtNumber(y)} = ${fmtNumber(r)}`;
        } else if (m === 'what') {
          const r = pctWhat(x, y);
          grid.set([{ label: `${fmtNumber(x)} as % of ${fmtNumber(y)}`, value: `${fmtNumber(r, 4)}%`, kind: 'good' }]);
          formula.textContent = `Formula: (${fmtNumber(x)} ÷ ${fmtNumber(y)}) × 100 = ${fmtNumber(r, 4)}%`;
        } else {
          const r = pctChange(x, y);
          grid.set([
            { label: 'Change', value: `${r > 0 ? '+' : ''}${fmtNumber(r, 4)}%`, kind: r >= 0 ? 'good' : 'bad' },
            { label: r >= 0 ? 'Increase' : 'Decrease', value: fmtNumber(Math.abs(r), 4) + '%' },
            { label: 'Difference', value: fmtNumber(y - x) },
          ]);
          formula.textContent = `Formula: ((${fmtNumber(y)} − ${fmtNumber(x)}) ÷ |${fmtNumber(x)}|) × 100`;
        }
        status.set('Calculated ✓', 'success');
      } catch (e) { status.set(e.message, 'error'); }
    };
    const form = h('div', {class:'calculator-fields'}, field({ label: 'Calculation type', control: mode }),
      h('div', { class: 'field-row' }, field({ label: 'X', control: a, id: 'pa' }), field({ label: 'Y', control: b, id: 'pb' })),
      actionsRow(btn({ label: 'Calculate', icon: 'percent', onClick: run })), status);
    const result = h('section', {class:'calculator-result', 'aria-label':'Calculation result'},
      h('h2',{text:'Result'}), h('p',{class:'result-empty',text:'Enter both numbers and select Calculate.'}), grid, formula);
    root.append(h('div',{class:'calculator-workspace'}, form, result));
    // Replace the two actual input labels; preserve the mode's group label.
    root.querySelector('label[for="pa"]').replaceWith(labelA);
    root.querySelector('label[for="pb"]').replaceWith(labelB);
    applyMode();
    shareState(root, [['mode', { get: () => mode.getValue(), set: (v) => { mode.setValue(v); applyMode(); } }], ['x', a], ['y', b]], run);
  },

  'percentage-change'(root) {
    const from = input({ type: 'number', step: 'any', placeholder: 'e.g. 80' });
    const to = input({ type: 'number', step: 'any', placeholder: 'e.g. 100' });
    const grid = statsGrid();
    const formula = h('p', { class: 'hint', style: 'margin-top:8px' });
    const status = statusLine('');
    const run = () => {
      const a = num(from), b = num(to);
      if (!isFin(a) || !isFin(b)) { grid.replaceChildren(); formula.textContent = ''; status.set('Enter both values.', 'warning'); return; }
      try {
        const r = pctChange(a, b);
        const signed = `${r > 0 ? '+' : ''}${fmtNumber(r, 4)}%`;
        const reverse = b !== 0 ? pctChange(b, a) : null;
        grid.set([
          { label: 'Percentage change', value: signed, kind: r >= 0 ? 'good' : 'bad' },
          { label: 'Absolute difference', value: fmtNumber(b - a) },
          { label: 'Multiplier', value: `${fmtNumber(b / a, 4)}×` },
          { label: 'Reverse change', value: reverse == null ? 'Undefined' : `${reverse > 0 ? '+' : ''}${fmtNumber(reverse, 4)}%` },
        ]);
        formula.textContent = `Formula: ((${fmtNumber(b)} − ${fmtNumber(a)}) ÷ |${fmtNumber(a)}|) × 100 = ${signed}`;
        status.set(r === 0
          ? 'No change — the starting and new values are the same.'
          : `The value went ${r > 0 ? 'up' : 'down'} by ${fmtNumber(Math.abs(r), 4)}%. ${reverse == null ? 'The reverse percentage change is undefined from a new value of zero.' : `Going back would be a ${fmtNumber(Math.abs(reverse), 4)}% change because the base value is different.`}`,
        'success');
      } catch (e) { grid.replaceChildren(); formula.textContent = ''; status.set(e.message, 'error'); }
    };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Starting value', control: from }), field({ label: 'New value', control: to })),
      actionsRow(btn({ label: 'Calculate change', icon: 'trending', onClick: run })), grid, formula, status);
    const invalidate = () => { grid.replaceChildren(); formula.textContent = ''; status.set('Inputs changed. Calculate again.', 'info'); };
    from.addEventListener('input', invalidate); to.addEventListener('input', invalidate);
    shareState(root, [['from', from], ['to', to]], run);
  },

  'discount-calculator'(root) {
    const price = input({ type: 'number', step: 'any', min: 0, placeholder: 'e.g. 249.99' });
    const d1 = input({ type: 'number', step: 'any', min: 0, max: 100, value: '20' });
    const d2 = input({ type: 'number', step: 'any', min: 0, max: 100, placeholder: 'optional' });
    const tax = input({ type: 'number', step: 'any', min: 0, placeholder: 'optional' });
    const grid = statsGrid();
    const status = statusLine('');
    const steps = h('div', {});
    const run = () => {
      grid.replaceChildren(); steps.replaceChildren();
      const p = num(price), pcts = [d1, d2].filter(el => el.value !== '' || el.validity.badInput).map(num);
      const t = tax.value === '' && !tax.validity.badInput ? 0 : num(tax);
      try {
      const r = discountCalc(p, pcts, t);
      grid.set([
        { label: 'Final price', value: money(r.final), kind: 'good' },
        { label: 'You save', value: money(r.saved), kind: r.saved > 0 ? 'good' : '' },
        { label: 'After discounts', value: money(r.afterDiscount) },
        ...(t ? [{ label: `Tax (${t}%)`, value: money(r.tax) }] : []),
      ]);
      steps.replaceChildren(table({ headers: ['Step', 'Discount', 'Amount off', 'Price after'], rows: r.steps.map((s, i) => [i + 1 === 1 ? 'Discount' : `Extra discount`, `${s.pct}%`, money(s.cut), money(s.after)]) }));
      status.set(`Original ${money(p)} → final ${money(r.final)}.`, 'success');
      } catch (e) { status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Original price', control: price }),
      h('div', { class: 'field-row' }, field({ label: 'Discount %', control: d1 }), field({ label: 'Extra discount %', control: d2, hint: 'Applied after the first' }), field({ label: 'Tax %', control: tax, hint: 'On the discounted price' })),
      actionsRow(btn({ label: 'Calculate', icon: 'tag', onClick: run })), grid, steps, status);
    clearOnEdit(root, status, grid, steps);
    shareState(root, [['price', price], ['off', d1], ['extra', d2], ['tax', tax]], run);
  },

  'age-calculator'(root) {
    const dob = input({ type: 'date' });
    const at = input({ type: 'date' });
    const leap = select({ options: [{v:'feb28',t:'February 28'}, {v:'mar1',t:'March 1'}], value:'feb28' });
    const grid = statsGrid();
    const status = statusLine('Pick a date of birth to begin.');
    const run = () => {
      if (!dob.value) { grid.replaceChildren(); status.set('Pick a date of birth first.', 'warning'); return; }
      try {
        const r = ageCalc(dob.value, at.value || undefined, leap.value);
        grid.set([
          { label: 'Age', value: `${r.years}y ${r.months}m ${r.days}d`, kind: 'good' },
          { label: 'In years', value: `${r.years}` },
          { label: 'Total months', value: fmtNumber(r.years * 12 + r.months) },
          { label: 'Total weeks', value: fmtNumber(r.weeks) },
          { label: 'Total days', value: fmtNumber(r.totalDays) },
          { label: 'Total hours', value: fmtNumber(r.hours) },
          { label: 'Next birthday on or after reference date', value: r.nextBirthday },
          { label: r.birthdayToday ? 'Birthday today! 🎂' : 'Next birthday in', value: r.birthdayToday ? 'Today' : `${r.daysToBirthday} days`, kind: r.birthdayToday ? 'good' : '' },
        ]);
        status.set('Calendar age counts complete years, then months from the last birthday, then remaining days. Hours are 24 per calendar day, not actual elapsed hours. February 29 policy is a convention, not legal advice.', 'info');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(h('div', { class: 'field-row' },
        field({ label: 'Date of birth', control: dob }),
        field({ label: 'Age at date', control: at, hint: 'Defaults to today' }),
        field({ label: 'February 29 birthday in non-leap years', control: leap })),
      actionsRow(btn({ label: 'Calculate age', icon: 'cake', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['dob', dob], ['at', at], ['leap', leap]], run);
  },

  'bmi-calculator'(root) {
    const unit = segControl({ options: [{ v: 'metric', t: 'Metric (cm, kg)' }, { v: 'imperial', t: 'Imperial (ft/in, lb)' }], value: 'metric', ariaLabel: 'Units' });
    const cm = input({ type: 'number', step: 'any', placeholder: 'e.g. 172' });
    const kg = input({ type: 'number', step: 'any', placeholder: 'e.g. 68' });
    const ft = input({ type: 'number', step: 'any', placeholder: 'feet, e.g. 5' });
    const inch = input({ type: 'number', step: 'any', placeholder: 'inches, e.g. 8' });
    const lb = input({ type: 'number', step: 'any', placeholder: 'e.g. 150' });
    const metricRow = h('div', { class: 'field-row' }, field({ label: 'Height (cm)', control: cm }), field({ label: 'Weight (kg)', control: kg }));
    const imperialRow = h('div', { class: 'field-row', hidden: true }, field({ label: 'Height', control: h('div', { style: 'display:flex;gap:8px' }, ft, inch) }), field({ label: 'Weight (lb)', control: lb }));
    const applyUnits = () => {
      const imperial = unit.getValue() === 'imperial';
      metricRow.hidden = imperial;
      imperialRow.hidden = !imperial;
    };
    unit.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setTimeout(applyUnits, 0)));
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      try {
        const imperial = unit.getValue() === 'imperial';
        const r = imperial
          ? bmiCalc({ ft: ft.value === '' && !ft.validity.badInput ? 0 : num(ft), inch: inch.value === '' && !inch.validity.badInput ? 0 : num(inch), lb: num(lb) })
          : bmiCalc({ cm: num(cm), kg: num(kg) });
        grid.set([
          { label: 'Your BMI', value: [18.5,25,30].some(t => r.rawBmi < t && r.bmi >= t) ? String(r.rawBmi) : r.bmi.toFixed(1), kind: r.cls },
          { label: 'Category', value: r.category, kind: r.cls },
          { label: 'Adult healthy BMI weight interval (approx.)', value: `${r.healthyMin.toFixed(1)} to <${r.healthyMax.toFixed(1)} kg`, kind: '' },
        ]);
        status.set('Adult BMI screening (ages 20+), based on unrounded BMI; not for children, pregnancy or diagnosis. BMI does not measure body fat or health directly.', 'info');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Units', control: unit }), metricRow, imperialRow,
      actionsRow(btn({ label: 'Calculate BMI', icon: 'activity', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['units', { get: () => unit.getValue(), set: (v) => { unit.setValue(v); applyUnits(); } }], ['cm', cm], ['kg', kg], ['ft', ft], ['in', inch], ['lb', lb]], run);
  },

  'gst-calculator'(root) {
    const mode = segControl({ options: [{ v: 'add', t: 'Add GST' }, { v: 'remove', t: 'Remove GST' }], value: 'add', ariaLabel: 'Mode' });
    const amount = input({ type: 'number', step: 'any', placeholder: 'e.g. 1000' });
    const rate = select({ options: [{ v: 0, t: '0%' }, { v: 5, t: '5%' }, { v: 12, t: '12% (if applicable)' }, { v: 18, t: '18%' }, { v: 28, t: '28% (if applicable)' }, { v: 40, t: '40% (if applicable)' }, { v: 'custom', t: 'Custom…' }], value: 18 });
    const custom = input({ type: 'number', step: 'any', placeholder: 'rate %', hidden: true });
    rate.addEventListener('change', () => { custom.hidden = rate.value !== 'custom'; });
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      const r = rate.value === 'custom' ? num(custom) : Number(rate.value);
      try {
        const res = gstCalc({ amount: num(amount), rate: r, mode: mode.getValue() });
        grid.set([
          { label: 'Base (net)', value: money(res.net) },
          { label: `GST @ ${fmtNumber(r)}%`, value: money(res.gst), kind: 'warn' },
          { label: 'Total (gross)', value: money(res.gross), kind: 'good' },
          { label: 'CGST split', value: money(res.cgst) },
          { label: 'SGST split', value: money(res.sgst) },
        ]);
        status.set(`${mode.getValue() === 'add' ? 'GST added' : 'GST extracted'}. Equal CGST/SGST is an illustrative intra-state split; inter-state supplies generally use IGST. Cess and special rules are excluded.`, 'success');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Mode', control: mode }),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Amount', control: amount, hint: 'Before GST when adding; including GST when extracting.' }),
        field({ label: 'GST rate', control: rate, hint: 'Choose the applicable rate yourself; presets do not determine the rate for a supply.' }),
        field({ label: 'Custom rate', control: custom })),
      actionsRow(btn({ label: 'Calculate GST', icon: 'receipt', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [
      ['mode', { get: () => mode.getValue(), set: (v) => mode.setValue(v) }],
      ['amount', amount],
      ['rate', {
        get: () => (rate.value === 'custom' ? custom.value : rate.value),
        set: (v) => {
          if ([...rate.options].some((o) => o.value === String(v) && o.value !== 'custom')) { rate.value = String(v); custom.hidden = true; }
          else { rate.value = 'custom'; custom.hidden = false; custom.value = v; }
        },
      }],
    ], run);
  },

  'emi-calculator'(root) {
    const principal = input({ type: 'number', step: 'any', placeholder: 'e.g. 3000000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 8.5', value: '8.5' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 20', value: '20' });
    const monthsOnly = switchChip({ label: 'Tenure is in months' });
    const compareRate = input({type:'number',step:'any',placeholder:'Optional'});
    const compareTenure = input({type:'number',step:'any',placeholder:'Optional'});
    const compareOut = resultPanel({label:'EMI comparison report',download:true,downloadName:'emi-comparison.txt',placeholder:'Enter both comparison fields and calculate to see a report.'});
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    let current = null;
    const renderSchedule = r => {
      const yearSelect = select({ options: r.years.map(y => ({ v: String(y.year), t: `Year ${y.year}` })) });
      const monthlyWrap = h('div', {});
      const renderMonth = () => {
        const year = Number(yearSelect.value);
        monthlyWrap.replaceChildren(table({ headers: ['Month', 'Payment', 'Principal', 'Interest', 'Balance'], rows: r.schedule.filter(row => Math.ceil(row.month / 12) === year).map(row => [String(row.month), money(row.payment), money(row.principal), money(row.interest), money(row.balance)]) }));
      };
      yearSelect.addEventListener('change', renderMonth);
      const csv = () => ['Month,Payment,Principal,Interest,Balance', ...r.schedule.map(row => [row.month, row.payment, row.principal, row.interest, row.balance].map((v, i) => i ? v.toFixed(2) : String(v)).join(','))].join('\r\n') + '\r\n';
      scheduleWrap.replaceChildren(
        h('h3', { text: 'Primary loan: year-by-year balance', style: 'margin:20px 0 10px' }),
        table({ headers: ['Year', 'Paid so far', 'Interest so far', 'Balance left'], rows: r.years.map(y => [`Y${y.year}`, money(y.paid), money(y.interestTotal), money(y.balance)]) }),
        h('h3', { text: 'Primary loan: monthly amortization', style: 'margin:20px 0 10px' }),
        field({ label: 'Schedule year', control: yearSelect }), monthlyWrap,
        h('p', { class: 'hint', text: 'CSV contains all months for the primary loan and loan amounts. Rows are rounded independently to two decimals, so displayed totals may not add exactly. Keep the file private.' }),
        downloadButton(() => current === r ? csv() : '', 'emi-schedule.csv', { label: 'Download monthly CSV', mime: 'text/csv;charset=utf-8', small: false }));
      renderMonth();
    };
    const run = () => {
      const P = num(principal), R = num(rate);
      const n = num(years) * (monthsOnly.querySelector('input').checked ? 1 : 12);
      try {
        const wantsComparison = compareRate.value.trim() !== '' || compareTenure.value.trim() !== '';
        if (wantsComparison && (!compareRate.value.trim() || !compareTenure.value.trim())) throw new Error('Enter both the comparison rate and tenure, or leave both blank.');
        const rateB = num(compareRate), nB = num(compareTenure) * (monthsOnly.querySelector('input').checked ? 1 : 12);
        const comparison = wantsComparison ? compareEmiScenarios(P, R, n, rateB, nB) : null;
        const r = comparison ? comparison.a : emiCalc(P, R, n); current = r;
        if (comparison) {
          const signed = value => `${value > 0 ? '+' : value < 0 ? '−' : ''}${money(Math.abs(value))}`;
          compareOut.set([
            'Fixed-rate EMI comparison (B minus A). Same loan amount; figures rounded independently.',
            `Loan amount: ${money(P)}`,
            `Scenario A: ${R}% annually, ${n} months; EMI ${money(r.emi)}; interest ${money(r.totalInterest)}; total ${money(r.total)}.`,
            `Scenario B: ${rateB}% annually, ${nB} months; EMI ${money(comparison.b.emi)}; interest ${money(comparison.b.totalInterest)}; total ${money(comparison.b.total)}.`,
            `B minus A: monthly EMI ${signed(comparison.monthlyDifference)}; total interest ${signed(comparison.interestDifference)}; total repayment ${signed(comparison.repaymentDifference)}.`,
            'Monthly reducing balance; fixed rates. Fees, taxes, insurance, rate changes, prepayments and lender-specific rounding and day-count rules excluded. Not a lender quote.'
          ].join('\n'));
        } else compareOut.placeholder();
        grid.set([
          { label: 'Monthly EMI', value: money(r.emi), kind: 'good' },
          { label: 'Total interest', value: money(r.totalInterest), kind: 'warn' },
          { label: 'Total repayment', value: money(r.total) },
          { label: 'Payments', value: `${n}` },
        ]);
        renderSchedule(r);
        status.set(`EMI ${money(r.emi)} per month for ${n} payments. Fixed rate and monthly reducing balance assumed; fees, taxes, rate changes and lender-specific rounding excluded.`, 'success');
      } catch (e) { current = null; grid.replaceChildren(); scheduleWrap.replaceChildren(); compareOut.placeholder(); status.set(e.message, 'error'); }
    };
    const invalidate = () => { current = null; grid.replaceChildren(); scheduleWrap.replaceChildren(); compareOut.placeholder(); status.set('Inputs changed. Calculate again.', 'info'); };
    [principal, rate, years, compareRate, compareTenure, monthsOnly.querySelector('input')].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    root.append(h('p', { class: 'hint', text: 'Estimate for a fixed-rate loan with monthly reducing-balance interest. Actual lender schedules, fees, rate changes and rounding can differ.' }),
      field({ label: 'Loan amount', control: principal }),
      h('div', { class: 'field-row' },
        field({ label: 'Annual interest rate %', control: rate }),
        field({ label: 'Tenure', control: years, hint: 'Years (or months if toggled below)' })),
      h('div', { class: 'switch-row', style: 'margin-bottom:6px' }, monthsOnly),
      h('h3',{text:'Compare another loan scenario (optional)'}),
      h('p',{class:'hint',text:'Uses the same loan amount and the same tenure unit selected above. Enter both fields or leave both blank. Comparison excludes fees and lender-specific terms.'}),
      h('div',{class:'field-row'},field({label:'Comparison annual rate %',control:compareRate}),field({label:'Comparison tenure',control:compareTenure})),
      actionsRow(btn({ label: 'Calculate EMI', icon: 'bank', onClick: run })), grid, compareOut.panel, scheduleWrap, status);
    shareState(root, [
      ['amount', principal], ['rate', rate], ['tenure', years], ['compareRate', compareRate], ['compareTenure', compareTenure],
      ['unit', { get: () => (monthsOnly.querySelector('input').checked ? 'months' : ''), set: (v) => { monthsOnly.querySelector('input').checked = v === 'months'; } }],
    ], run);
  },

  'tip-calculator'(root) {
    const bill = input({ type: 'number', step: 'any', min: 0, placeholder: 'e.g. 84.50' });
    const pct = input({ type: 'number', step: 'any', min: 0, value: '15' });
    const people = input({ type: 'number', step: '1', min: 1, value: '1' });
    const roundTip = switchChip({ label: 'Round tip up' });
    const roundTotal = switchChip({ label: 'Round total up' });
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      try {
        const r = tipCalc(num(bill), num(pct), num(people), {
          roundTip: roundTip.querySelector('input').checked,
          roundTotal: roundTotal.querySelector('input').checked,
        });
        const n = num(people);
        grid.set([
          { label: 'Tip', value: money(r.tip) },
          { label: 'Total', value: money(r.total), kind: 'good' },
          ...(n > 1 ? [
            { label: `Per person (${n})`, value: money(r.perPerson), kind: 'good' },
            { label: 'Tip per person', value: money(r.tipPerPerson) },
          ] : []),
        ]);
        status.set(`A ${fmtNumber(num(pct))}% tip on ${money(num(bill))}.`, 'success');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Bill amount', control: bill }),
      h('div', { class: 'field-row' },
        field({ label: 'Tip %', control: pct, hint: 'Try 10 / 15 / 18 / 20' }),
        field({ label: 'Split between', control: people }),
        ),
      h('div', { class: 'switch-row', style: 'margin-bottom:6px' }, roundTip, roundTotal),
      actionsRow(btn({ label: 'Calculate tip', icon: 'coins', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [
      ['bill', bill], ['tip', pct], ['people', people],
      ['round', {
        get: () => [roundTip.querySelector('input').checked ? 'tip' : '', roundTotal.querySelector('input').checked ? 'total' : ''].filter(Boolean).join('-'),
        set: (v) => { roundTip.querySelector('input').checked = v.includes('tip'); roundTotal.querySelector('input').checked = v.includes('total'); },
      }],
    ], run);
  },

  'compound-interest-calculator'(root) {
    const principal = input({ type: 'number', step: 'any', placeholder: 'e.g. 10000', value: '10000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 7', value: '7' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 10', value: '10' });
    const unit = select({ options: [{ v: 'years', t: 'Years' }, { v: 'months', t: 'Months' }], value: 'years' });
    const freq = select({ options: [{ v: 1, t: 'Yearly' }, { v: 2, t: 'Half-yearly' }, { v: 4, t: 'Quarterly' }, { v: 12, t: 'Monthly' }, { v: 52, t: 'Weekly' }, { v: 365, t: 'Daily' }], value: 12 });
    const contrib = input({ type: 'number', step: 'any', placeholder: 'optional, per month' });
    const timing = select({ options: [{ v: 'end', t: 'End of month' }, { v: 'begin', t: 'Start of month' }], value: 'end' });
    const grid = statsGrid(), status = statusLine(''), scheduleWrap = h('div', {});
    let current = null;
    const run = () => {
      try {
        const duration = num(years), annualRate = num(rate), frequency = Number(freq.value);
        const r = compoundInterest({
          principal: num(principal), annualRatePct: annualRate, years: unit.value === 'months' ? duration / 12 : duration,
          perYear: frequency, monthlyContribution: optionalNum(contrib), contributionTiming: timing.value,
        });
        const effective = Math.expm1(Math.log1p(annualRate / 100 / frequency) * frequency) * 100;
        current = r;
        grid.set([
          { label: 'Final balance', value: money(r.finalBalance), kind: 'good' },
          { label: 'Interest earned', value: money(r.totalInterest), kind: 'warn' },
          { label: 'Total contributed', value: money(r.totalContributed) },
          { label: 'Effective annual rate', value: `${fmtNumber(effective, 3)}%` },
          { label: 'Growth multiple', value: r.totalContributed ? `${fmtNumber(r.finalBalance / r.totalContributed, 2)}×` : '—' },
        ]);
        const csv = () => ['Months,Years,Balance,Contributed,Interest', ...r.schedule.map(s => [Math.round(s.year * 12), s.year, s.balance.toFixed(2), s.contributed.toFixed(2), s.interest.toFixed(2)].join(','))].join('\r\n') + '\r\n';
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Growth schedule', style: 'margin:20px 0 10px' }),
          table({ headers: ['Years elapsed', 'Balance', 'Contributed', 'Interest'], rows: r.schedule.map((s) => [String(s.year), money(s.balance), money(s.contributed), money(s.interest)]) }),
          h('p', { class: 'hint', text: 'Schedule includes each complete year and the final partial year. CSV contains your figures; keep it private. Values are rounded independently.' }),
          downloadButton(() => current === r ? csv() : '', 'compound-growth-schedule.csv', { label: 'Download growth CSV', mime: 'text/csv;charset=utf-8', small: false }));
        status.set(`Contributions are added at the ${timing.value === 'begin' ? 'start' : 'end'} of each month. Monthly growth is the equivalent rate derived from the selected nominal rate and compounding frequency. Estimates exclude taxes, fees, inflation and changing rates.`, 'info');
      } catch (e) { current = null; grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    const invalidate = () => { current = null; grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set('Inputs changed. Calculate again.', 'info'); };
    [principal, rate, years, unit, freq, contrib, timing].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    root.append(
      h('p', { class: 'hint', text: 'A hypothetical fixed-rate projection in your chosen currency, not a guaranteed return or a bank-specific statement.' }),
      h('div', { class: 'field-row' },
        field({ label: 'Principal', control: principal, hint: 'Enter 0 if starting with contributions only.' }),
        field({ label: 'Annual nominal rate %', control: rate }),
        field({ label: 'Duration', control: years, hint: 'Whole months only; up to 100 years.' }),
        field({ label: 'Duration unit', control: unit }),
        field({ label: 'Compounding', control: freq })),
      h('div', { class: 'field-row' }, field({ label: 'Additional contribution', control: contrib, hint: 'Per month, optional' }), field({ label: 'Contribution timing', control: timing })),
      actionsRow(btn({ label: 'Calculate growth', icon: 'trending', onClick: run })), grid, scheduleWrap, status);
    shareState(root, [['principal', principal], ['rate', rate], ['years', years], ['unit', unit], ['freq', freq], ['contrib', contrib], ['timing', timing]], run);
  },

  'simple-interest-calculator'(root) {
    const principal = input({ type: 'number', step: 'any', placeholder: 'e.g. 5000', value: '5000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 6', value: '6' });
    const time = input({ type: 'number', step: 'any', placeholder: 'e.g. 3', value: '3' });
    const unit = select({ options: [{ v: 'years', t: 'Years' }, { v: 'months', t: 'Months' }, { v: 'days', t: 'Days' }], value: 'years' });
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      try {
        const r = simpleInterest({ principal: num(principal), annualRatePct: num(rate), time: num(time), unit: unit.value });
        grid.set([
          { label: 'Interest', value: money(r.interest), kind: 'warn' },
          { label: 'Total amount', value: money(r.total), kind: 'good' },
          { label: 'Interest per year', value: money(r.interest / r.years) },
        ]);
        status.set(`Formula: P × R × T = ${fmtNumber(num(principal))} × ${fmtNumber(num(rate))}% × ${fmtNumber(r.years, 4)} yr. Days use a fixed 365-day year; results are estimates.`, 'info');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Principal', control: principal }),
        field({ label: 'Annual rate %', control: rate, hint: '0–100%' }),
        field({ label: 'Time', control: time, hint: 'Up to 100 years; days use 365 per year' }),
        field({ label: 'Unit', control: unit })),
      actionsRow(btn({ label: 'Calculate interest', icon: 'trending', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['principal', principal], ['rate', rate], ['time', time], ['unit', unit]], run);
  },

  'sip-calculator'(root) {
    const monthly = input({ type: 'number', step: 'any', placeholder: 'e.g. 10000', value: '10000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 12', value: '12' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 15', value: '15' });
    const step = input({ type: 'number', min: 0, max: 100, step: 'any', value: '0' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const run = () => {
      try {
        const r = sipCalc({ monthly: num(monthly), annualRatePct: num(rate), years: num(years), stepUpPct: num(step) });
        grid.set([
          { label: 'Invested amount', value: money(r.invested) },
          { label: 'Est. gains', value: money(r.gain), kind: 'warn' },
          { label: 'Maturity value', value: money(r.maturity), kind: 'good' },
          { label: 'Months', value: `${r.months}` },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year growth', style: 'margin:20px 0 10px' }),
          table({ headers: ['Year', 'Invested', 'Est. gains', 'Value'], rows: r.schedule.map((y) => [`Y${y.year}`, money(y.invested), money(y.gain), money(y.balance)]) }));
        status.set(`Starting at ${money(num(monthly))} a month with ${fmtNumber(num(step))}% annual step-up for ${fmtNumber(num(years))} years at ${fmtNumber(num(rate))}% expected return. Estimates only — mutual fund returns are not guaranteed.`, 'success');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Monthly investment', control: monthly }),
        field({ label: 'Expected return % (p.a.)', control: rate }),
        field({ label: 'Duration (years)', control: years }),
        field({ label: 'Annual step-up (%)', control: step, hint: 'Increase the monthly contribution after every 12 deposits. 0% keeps it fixed.' })),
      actionsRow(btn({ label: 'Calculate SIP', icon: 'trending', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['monthly', monthly], ['rate', rate], ['years', years], ['step', step]], run);
  },

  'ppf-calculator'(root) {
    const yearly = input({ type: 'number', step: 'any', placeholder: 'e.g. 150000', value: '150000' });
    const opening = input({ type: 'number', step: 'any', value: '0' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 7.1', value: '7.1' });
    const years = input({ type: 'number', step: '1', placeholder: 'e.g. 15', value: '15' });
    const timing = select({ options: [{ v:'annual', t:'Annual lump sum by 5 April' }, { v:'monthly-early', t:'Monthly by the 5th' }, { v:'monthly-late', t:'Monthly after the 5th' }], value:'annual' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const run = () => {
      try {
        const r = ppfCalc({ yearlyDeposit: num(yearly), openingBalance: num(opening), annualRatePct: num(rate), years: num(years), timing: timing.value });
        grid.set([
          { label: 'Opening balance', value: money(r.openingBalance) },
          { label: 'New deposits', value: money(r.invested) },
          { label: 'Estimated interest', value: money(r.totalInterest), kind: 'warn' },
          { label: 'Projected balance', value: money(r.maturity), kind: 'good' },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year projection', style: 'margin:20px 0 10px' }),
          table({ headers: ['Year', 'Deposit', 'Interest', 'Balance'], rows: r.schedule.map((y) => [`Y${y.year}`, money(y.deposit), money(y.interest), money(y.balance)]) }));
        const warning = r.overLimit ? 'Above ₹1,50,000 per financial year: illustrative only, not a valid deposit projection.' : r.belowMinimum ? 'Below ₹500 per financial year: account status and eligibility depend on PPF rules; zero deposits can be relevant for eligible extensions.' : '';
        status.set(`${warning} Projection assumes a fixed rate and full April–March financial years; actual rates, transactions, eligibility and rounding can differ.`.trim(), warning ? 'warning' : 'success');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('p', { class: 'hint', text: 'Estimate only: assumes a balance at the start of April, equal deposits, one constant rate and annual interest credit. No withdrawals, loans, account opening date or actual maturity calculation. Check current rates and account rules.' }),
      h('div', { class: 'field-row' },
        field({ label: 'Yearly deposit', control: yearly, hint: 'Total per financial year; monthly options split this evenly into 12.' }),
        field({ label: 'Opening balance at start of April', control: opening }),
        field({ label: 'Interest rate % (p.a.)', control: rate, hint: 'Assumed constant; verify the current rate.' }),
        field({ label: 'Duration (years)', control: years, hint: 'Full financial years; not an actual maturity date.' }),
        field({ label: 'Deposit timing', control: timing })),
      actionsRow(btn({ label: 'Calculate PPF', icon: 'bank', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['yearly', yearly], ['opening', opening], ['rate', rate], ['years', years], ['timing', timing]], run);
  },

  'fd-calculator'(root) {
    const principal = input({ type: 'number', step: 'any', placeholder: 'e.g. 100000', value: '100000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 6.5', value: '6.5' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 5', value: '5' });
    const freq = select({ options: [{ v: '4', t: 'Quarterly' }, { v: '2', t: 'Half-yearly' }, { v: '1', t: 'Yearly' }, { v: '12', t: 'Monthly' }], value: '4' });
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      try {
        const r = fdCalc({ principal: num(principal), annualRatePct: num(rate), years: num(years), perYear: Number(freq.value) });
        grid.set([
          { label: 'Deposit amount', value: money(num(principal)) },
          { label: 'Interest earned', value: money(r.interest), kind: 'warn' },
          { label: 'Maturity value', value: money(r.maturity), kind: 'good' },
          { label: 'Effective yield', value: `${fmtNumber(r.effectiveYield, 2)}% p.a.` },
        ]);
        status.set(`Estimate after ${fmtNumber(num(years))} years using fractional-period exponential compounding; banks may calculate broken periods differently. Taxes, TDS and fees are excluded.`, 'success');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Deposit amount', control: principal }),
        field({ label: 'Interest rate % (p.a.)', control: rate, hint: '0–100%' }),
        field({ label: 'Tenure (years)', control: years, hint: 'Up to 100 years; fractional periods are estimated' }),
        field({ label: 'Compounding', control: freq })),
      actionsRow(btn({ label: 'Calculate FD', icon: 'coins', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['principal', principal], ['rate', rate], ['years', years], ['freq', freq]], run);
  },

  'income-tax-calculator'(root) {
    const salary = input({ type: 'number', step: 'any', placeholder: 'e.g. 1500000', value: '1500000' });
    const other = input({ type: 'number', step: 'any', placeholder: 'e.g. 50000', value: '0' });
    const deductions = input({ type: 'number', step: 'any', placeholder: 'e.g. 150000', value: '150000' });
    const deductionsNew = input({ type: 'number', step: 'any', placeholder: 'e.g. 50000', value: '0' });
    const age = select({ options: [{ v: 'below60', t: 'Below 60 years' }, { v: '60to79', t: '60–79 years (senior)' }, { v: '80plus', t: '80+ years (super senior)' }], value: 'below60' });
    const taxPeriod = select({options:[{v:'2026',t:'TY 2026–27 (Income-tax Act 2025)'},{v:'2025',t:'FY 2025–26 (AY 2026–27, Income-tax Act 1961)'}],value:'2026'});
    const periodLabel=()=>taxPeriod.value==='2026'?'TY 2026–27':'FY 2025–26 (AY 2026–27)';
    const rebateSection=()=>taxPeriod.value==='2026'?'156':'87A';
    const inr = (v) => `₹${money(v)}`;
    const grid = statsGrid();
    const status = statusLine('');
    const detailWrap = h('div', {});
    const breakdown = (title, r, stdNote) => h('div', {},
      h('h3', { text: title, style: 'margin:20px 0 10px' }),
      table({
        headers: ['Step', 'Amount'],
        rows: [
          ['Taxable income', inr(r.taxable)],
          ...r.rows.map((s) => [`${inr(s.from)} – ${s.to === Infinity ? 'above' : inr(s.to)} @ ${s.rate}%`, inr(s.tax)]),
          ...(r.rebate > 0 ? [['Less: rebate u/s '+rebateSection(), `− ${inr(r.rebate)}`]] : []),
          ...(r.marginalRelief > 0 ? [['Less: marginal relief', `− ${inr(r.marginalRelief)}`]] : []),
          ...(r.surcharge > 0 ? [['Add: surcharge', inr(r.surcharge)]] : []),
          ['Add: health & education cess (4%)', inr(r.cess)],
          ['Total tax payable', inr(r.total)],
        ],
      }),
      h('p', { class: 'hint', text: stdNote }));
    const run = () => {
      try {
        const r = incomeTaxIndia({ grossSalary: num(salary), otherIncome: num(other), deductionsOld: num(deductions), deductionsNew: num(deductionsNew), ageGroup: age.value, taxPeriod: taxPeriod.value });
        grid.set([
          { label: 'New regime tax', value: inr(r.newRegime.total), kind: r.saving > 0 && r.better === 'new' ? 'good' : undefined },
          { label: 'Old regime tax', value: inr(r.oldRegime.total), kind: r.saving > 0 && r.better === 'old' ? 'good' : undefined },
          { label: 'You save with', value: r.saving === 0 ? 'Neither (tie)' : `${r.better === 'new' ? 'New' : 'Old'} regime` },
          { label: 'Saving', value: inr(r.saving), kind: 'good' },
        ]);
        detailWrap.replaceChildren(
          breakdown('New regime — '+periodLabel(), r.newRegime, 'Includes up to ₹75,000 standard deduction (limited to salary), your eligible new-regime deductions, rebate under section '+rebateSection()+' up to ₹60,000 (taxable income up to ₹12 lakh) and marginal relief.'),
          breakdown('Old regime — '+periodLabel(), r.oldRegime, `Includes up to ₹50,000 standard deduction (limited to salary) plus your deductions of ${inr(num(deductions))}, and rebate under section ${rebateSection()} up to ₹12,500 (taxable income up to ₹5 lakh).`));
        status.set(r.saving < 0.5
          ? 'Both regimes give almost the same tax for these inputs.'
          : `The ${r.better} regime is cheaper by ${inr(r.saving)} for ${periodLabel()}. Resident-individual estimate using ordinary slab-rate income only. Special-rate incomes (capital gains etc.) and other filing rules are not modelled.`, 'success');
      } catch (e) { grid.replaceChildren(); detailWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('p', { class: 'hint' }, 'TY 2026–27 (Income-tax Act 2025) and FY 2025–26 (AY 2026–27, Income-tax Act 1961): resident individuals and ordinary slab-rate income only. Released rates checked 1 January 2027. Capital gains, special-rate income, detailed deduction eligibility and final statutory rounding are not modelled. Verify before filing using the ', h('a', {href:'https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/income-tax-calculator-um',target:'_blank',rel:'noopener noreferrer',text:'official Income Tax Department calculator guidance'}), '.'),
      field({ label: 'Tax period', control: taxPeriod }),
      h('div', { class: 'field-row' },
        field({ label: 'Gross salary (yearly)', control: salary }),
        field({ label: 'Other income (yearly)', control: other, hint: 'Ordinary slab-rate taxable income only; exclude capital gains and other special-rate income.' }),
        field({ label: 'Deductions (old regime)', control: deductions, hint: 'Enter eligible deductions and exemptions only; do not include the standard deduction again. Limits and eligibility are not checked.' }),
        field({ label: 'Deductions (new regime)', control: deductionsNew, hint: 'Only deductions eligible under the new regime, such as an eligible employer NPS contribution. Do not include the standard deduction. Eligibility and limits are not checked.' }),
        field({ label: 'Age', control: age })),
      actionsRow(btn({ label: 'Calculate tax', icon: 'receipt', onClick: run })), grid, detailWrap, status);
    clearOnEdit(root, status, grid, detailWrap);
    shareState(root, [['salary', salary], ['other', other], ['deductions', deductions], ['deductionsNew', deductionsNew], ['age', age], ['taxPeriod', taxPeriod]], run);
  },

  'rd-calculator'(root) {
    const monthly = input({ type: 'number', step: 'any', placeholder: 'e.g. 5000', value: '5000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 7', value: '7' });
    const years = input({ type: 'number', step: '1', placeholder: 'e.g. 5', value: '5' });
    const extraMonths = select({ options: [{ v: '0', t: '0 months' }, { v: '3', t: '3 months' }, { v: '6', t: '6 months' }, { v: '9', t: '9 months' }], value: '0' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const run = () => {
      try {
        const wholeYears = num(years);
        if (!Number.isInteger(wholeYears) || wholeYears < 0) throw new Error('Tenure years must be a non-negative whole number.');
        const totalMonths = wholeYears * 12 + Number(extraMonths.value);
        const r = rdCalc({ monthly: num(monthly), annualRatePct: num(rate), months: totalMonths });
        grid.set([
          { label: 'Total deposited', value: money(r.deposited) },
          { label: 'Interest earned', value: money(r.interest), kind: 'warn' },
          { label: 'Maturity value', value: money(r.maturity), kind: 'good' },
          { label: 'Tenure', value: `${r.months} months` },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year growth', style: 'margin:20px 0 10px' }),
          table({ headers: ['After', 'Deposited', 'Interest', 'Value'], rows: r.schedule.map((y) => [y.months % 12 === 0 ? `Y${y.months / 12}` : `${y.months} mo`, money(y.deposited), money(y.interest), money(y.value)]) }));
        status.set(`Depositing ${money(num(monthly))} a month at ${fmtNumber(num(rate))}% with quarterly compounding. Interest is taxed at your slab rate; the bank's method, actual deposit dates and taxes can change the result.`, 'success');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Monthly deposit', control: monthly }),
        field({ label: 'Interest rate % (p.a.)', control: rate, hint: '0–100%' }),
        field({ label: 'Tenure (years)', control: years, hint: 'Whole years plus the selected extra months; 3–1200 months total' }),
        field({ label: 'Plus', control: extraMonths })),
      actionsRow(btn({ label: 'Calculate RD', icon: 'bank', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['monthly', monthly], ['rate', rate], ['years', years], ['months', extraMonths]], run);
  },

  'cagr-calculator'(root) {
    const start = input({ type: 'number', step: 'any', placeholder: 'e.g. 100000', value: '100000' });
    const end = input({ type: 'number', step: 'any', placeholder: 'e.g. 250000', value: '250000' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 7', value: '7' });
    const grid = statsGrid();
    const status = statusLine('');
    const pathWrap = h('div', {});
    const run = () => {
      try {
        const r = cagrCalc({ startValue: num(start), endValue: num(end), years: num(years) });
        grid.set([
          { label: 'CAGR', value: `${fmtNumber(r.cagrPct, 2)}%`, kind: r.cagrPct >= 0 ? 'good' : 'bad' },
          { label: 'Total growth', value: `${fmtNumber(r.absoluteReturnPct, 2)}%` },
          { label: 'Growth multiple', value: `${fmtNumber(r.growthMultiple, 3)}×` },
          { label: r.gain >= 0 ? 'Gain' : 'Loss', value: money(Math.abs(r.gain)), kind: r.gain >= 0 ? 'good' : 'bad' },
        ]);
        const yrs = num(years);
        if (Number.isInteger(yrs) && yrs >= 1 && yrs <= 40 && num(end) > 0) {
          const g = r.cagrPct / 100;
          const rows = [];
          for (let y = 1; y <= yrs; y++) rows.push([`Y${y}`, money(num(start) * Math.pow(1 + g, y))]);
          pathWrap.replaceChildren(
            h('h3', { text: 'The smooth path CAGR implies', style: 'margin:20px 0 10px' }),
            table({ headers: ['Year', 'Value if growth were perfectly steady'], rows }),
            h('p', { class: 'hint', text: 'CAGR irons out all the ups and downs in between — the real path was bumpier than this.' }));
        } else pathWrap.replaceChildren();
        status.set(`Growing from ${money(num(start))} to ${money(num(end))} in ${fmtNumber(yrs)} years is a ${fmtNumber(r.cagrPct, 2)}% CAGR.`, 'success');
      } catch (e) { grid.replaceChildren(); pathWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Starting value', control: start }),
        field({ label: 'Ending value', control: end }),
        field({ label: 'Time period (years)', control: years })),
      actionsRow(btn({ label: 'Calculate CAGR', icon: 'trending', onClick: run })), grid, pathWrap, status);
    clearOnEdit(root, status, grid, pathWrap);
    shareState(root, [['start', start], ['end', end], ['years', years]], run);
  },

  'gratuity-calculator'(root) {
    const salary = input({ type: 'number', step: 'any', placeholder: 'e.g. 50000', value: '50000' });
    const years = input({ type: 'number', step: '1', placeholder: 'e.g. 20', value: '20' });
    const months = input({ type: 'number', step: '1', min: 0, max: 11, placeholder: '0–11', value: '0' });
    const inr = (v) => `₹${money(v)}`;
    const grid = statsGrid();
    const status = statusLine('');
    const run = () => {
      try {
        const r = gratuityCalc({ monthlySalary: num(salary), years: num(years), months: months.value === '' && !months.validity.badInput ? 0 : num(months) });
        grid.set([
          { label: 'Estimated statutory amount (if eligible)', value: inr(r.amount), kind: 'good' },
          ...(r.capped ? [{ label: 'Uncapped formula amount', value: inr(r.formulaAmount) }] : []),
          { label: 'Service counted', value: `${r.roundedYears} years` },
          { label: 'General five-year service threshold', value: r.eligible ? 'Met' : 'Not met', kind: r.eligible ? 'good' : 'warn' },
        ]);
        status.set(`Regular monthly-rated employee estimate: (15 ÷ 26) × ${inr(num(salary))} × ${r.roundedYears} years, capped at ₹20 lakh. Enter statutory wages under Section 2(88) of the Code on Social Security, 2020. The five-year threshold is general, not an eligibility decision; fixed-term employment, death, disability and other cases can differ. ${r.capped ? 'Statutory cap applied; better contractual terms may apply.' : ''}`, r.eligible ? 'info' : 'warning');
      } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Last monthly eligible wages (₹)', control: salary, hint: 'Use statutory wages for gratuity, not gross pay.' }),
        field({ label: 'Years of service', control: years }),
        field({ label: 'Extra months', control: months, hint: 'Over 6 counts as a full year' })),
      actionsRow(btn({ label: 'Calculate gratuity', icon: 'receipt', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['salary', salary], ['years', years], ['months', months]], run);
  },

  'lumpsum-calculator'(root) {
    const amount = input({ type: 'number', step: 'any', placeholder: 'e.g. 100000', value: '100000' });
    const rate = input({ type: 'number', step: 'any', placeholder: 'e.g. 12', value: '12' });
    const years = input({ type: 'number', step: 'any', placeholder: 'e.g. 10', value: '10' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const run = () => {
      try {
        const principal = num(amount);
        if (!Number.isFinite(principal) || principal <= 0) throw new Error('Enter a one-time investment greater than zero.');
        const r = compoundInterest({ principal, annualRatePct: num(rate), years: num(years), perYear: 1 });
        grid.set([
          { label: 'Invested amount', value: money(num(amount)) },
          { label: 'Est. gains', value: money(r.totalInterest), kind: 'warn' },
          { label: 'Maturity value', value: money(r.finalBalance), kind: 'good' },
          { label: 'Growth multiple', value: `${fmtNumber(r.finalBalance / (num(amount) || 1), 2)}×` },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year growth', style: 'margin:20px 0 10px' }),
          table({ headers: ['Year', 'Invested', 'Est. gains', 'Value'], rows: r.schedule.map((y) => [`Y${y.year}`, money(y.contributed), money(y.interest), money(y.balance)]) }));
        status.set(`A one-time ${money(num(amount))} for ${fmtNumber(num(years))} years at ${fmtNumber(num(rate))}% expected return, compounded yearly. Estimates only — market returns are not guaranteed.`, 'success');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'One-time investment', control: amount }),
        field({ label: 'Expected return % (p.a.)', control: rate }),
        field({ label: 'Duration (years)', control: years })),
      actionsRow(btn({ label: 'Calculate lumpsum', icon: 'coins', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['amount', amount], ['rate', rate], ['years', years]], run);
  },

  'nps-calculator'(root) {
    const age = input({ type: 'number', step: '1', min: 18, max: 74, value: '30' });
    const retire = input({ type: 'number', step: '1', min: 19, max: 75, value: '60' });
    const monthly = input({ type: 'number', step: 'any', value: '10000' });
    const corpusNow = input({ type: 'number', step: 'any', value: '0' });
    const rate = input({ type: 'number', step: 'any', value: '10' });
    const stepUp = input({ type: 'number', step: 'any', value: '5' });
    const annuityPct = input({ type: 'number', step: 'any', min: 0, max: 100, value: '40' });
    const annuityRate = input({ type: 'number', step: 'any', value: '7' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const inr = (v) => `₹${money(v)}`;
    const run = () => {
      try {
        const r = npsCalc({
          currentAge: num(age), retirementAge: num(retire),
          monthlyContribution: num(monthly), currentCorpus: optionalNum(corpusNow),
          annualReturnPct: num(rate), annualStepUpPct: optionalNum(stepUp),
          annuityPct: num(annuityPct), annuityRatePct: num(annuityRate),
        });
        grid.set([
          { label: 'Projected NPS corpus', value: inr(r.corpus), kind: 'good' },
          { label: 'You contribute from today', value: inr(r.newContributions) },
          { label: 'Estimated gains', value: inr(r.gains), kind: 'warn' },
          { label: 'Lump sum portion', value: inr(r.lumpSum) },
          { label: 'Used to buy annuity', value: inr(r.annuityCorpus) },
          { label: 'Estimated monthly pension', value: inr(r.monthlyPension), kind: 'good' },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Corpus by age', style: 'margin:20px 0 10px' }),
          table({ headers: ['Age', 'Starting + contributed', 'Est. gains', 'Corpus'], rows: r.schedule.map((y) => [String(y.age), inr(y.contributed), inr(y.gains), inr(y.balance)]) }));
        status.set(`Projection assumes contributions at the start of each month and a steady ${fmtNumber(num(rate))}% return. NPS is market-linked and annuity income depends on the annuity plan chosen at exit — this is an estimate, not a promise.`, 'success');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Current age', control: age }),
        field({ label: 'Retirement age', control: retire }),
        field({ label: 'Monthly contribution (₹)', control: monthly }),
        field({ label: 'Current corpus (₹)', control: corpusNow })),
      h('div', { class: 'field-row' },
        field({ label: 'Expected return % (p.a.)', control: rate }),
        field({ label: 'Yearly contribution step-up %', control: stepUp }),
        field({ label: 'Corpus used for annuity %', control: annuityPct }),
        field({ label: 'Expected annuity rate % (p.a.)', control: annuityRate })),
      actionsRow(btn({ label: 'Calculate NPS', icon: 'bank', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['age', age], ['retire', retire], ['monthly', monthly], ['corpus', corpusNow], ['rate', rate], ['step', stepUp], ['annuity', annuityPct], ['annuityRate', annuityRate]], run);
  },

  'epf-calculator'(root) {
    const basic = input({ type: 'number', step: 'any', value: '50000' });
    const age = input({ type: 'number', step: '1', min: 18, max: 70, value: '25' });
    const retire = input({ type: 'number', step: '1', min: 19, max: 70, value: '58' });
    const balanceNow = input({ type: 'number', step: 'any', value: '0' });
    const growth = input({ type: 'number', step: 'any', value: '5' });
    const rate = input({ type: 'number', step: 'any', value: '8.25' });
    const epsCap = input({ type: 'number', step: 'any', min: 0, max: 1000000, value: '2082.50' });
    const grid = statsGrid();
    const status = statusLine('');
    const scheduleWrap = h('div', {});
    const inr = (v) => `₹${money(v)}`;
    const run = () => {
      try {
        const ageValue = num(age), retireValue = num(retire);
        if (!Number.isInteger(ageValue) || ageValue < 18 || !Number.isInteger(retireValue) || retireValue > 70 || retireValue <= ageValue) throw new Error('Enter whole current and retirement ages from 18 to 70, with retirement later.');
        const years = retireValue - ageValue;
        const r = epfCalc({
          monthlyBasicDa: num(basic), years, currentBalance: optionalNum(balanceNow),
          annualSalaryGrowthPct: num(growth), annualInterestPct: num(rate), epsMonthlyCap: num(epsCap),
        });
        grid.set([
          { label: 'Projected EPF balance', value: inr(r.balance), kind: 'good' },
          { label: 'Your contributions', value: inr(r.employeeContribution) },
          { label: 'Employer’s EPF share', value: inr(r.employerEpfContribution) },
          { label: 'Interest credited', value: inr(r.totalInterest), kind: 'warn' },
          { label: 'Diverted to EPS (not EPF)', value: inr(r.epsContribution) },
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year EPF projection', style: 'margin:20px 0 10px' }),
          table({ headers: ['Year', 'Employee', 'Employer EPF', 'Interest', 'Balance'], rows: r.schedule.map((y) => [String(y.year), inr(y.employeeContribution), inr(y.employerEpfContribution), inr(y.interestCredited), inr(y.balance)]) }));
        status.set(`Assumes 12% employee + 12% employer contributions on the wage base you enter, with EPS diversion capped at ${inr(num(epsCap))}/month. The default EPS cap uses 8.33% of the ₹25,000 wage ceiling effective 17 Sep 2026 (before payroll rounding). 8.25% is an editable FY 2025-26 interest assumption, not a live rate. Actual EPS eligibility, wages, rounding and EPFO rules can differ; use your payslip and applicable scheme rules.`, 'info');
      } catch (e) { grid.replaceChildren(); scheduleWrap.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Monthly contribution wage base (₹)', control: basic, hint: 'Enter the PF wage base from your payroll.' }),
        field({ label: 'Current age', control: age }),
        field({ label: 'Retirement age', control: retire }),
        field({ label: 'Current EPF balance (₹)', control: balanceNow })),
      h('div', { class: 'field-row' },
        field({ label: 'Salary growth % (p.a.)', control: growth }),
        field({ label: 'Expected EPF interest % (p.a.)', control: rate }),
        field({ label: 'Monthly EPS diversion cap (₹)', control: epsCap, hint: 'Editable assumption; use 0 only if ineligible or no EPS contribution. Earlier ₹15,000 ceiling used about ₹1,250.' })),
      actionsRow(btn({ label: 'Calculate EPF', icon: 'shield', onClick: run })), grid, scheduleWrap, status);
    clearOnEdit(root, status, grid, scheduleWrap);
    shareState(root, [['basic', basic], ['age', age], ['retire', retire], ['balance', balanceNow], ['growth', growth], ['rate', rate], ['epsCap', epsCap]], run);
  },

  'loan-prepayment-calculator'(root) {
    const principal = input({ type: 'number', step: 'any', value: '120000' }), rate = input({ type: 'number', step: 'any', value: '0' }), payment = input({ type: 'number', step: 'any', value: '10000' }), extra = input({ type: 'number', step: 'any', value: '1000' }), lump = input({ type: 'number', step: 'any', value: '20000' }), month = input({ type: 'number', step: '1', value: '3' });
    const grid = statsGrid(), status = statusLine(''), detail = h('div', {});
    let current = null;
    const renderSchedule = r => {
      const scenario = select({ options: [{ v: 'accelerated', t: 'With prepayment' }, { v: 'baseline', t: 'Baseline' }] });
      const year = select({ options: [] }), rows = h('div', {});
      const showYear = () => {
        const selected = r[scenario.value].schedule.filter(row => Math.ceil(row.month / 12) === Number(year.value));
        rows.replaceChildren(table({ headers: ['Month', 'Interest', 'Regular', 'Extra', 'Lump sum', 'Balance'], rows: selected.map(row => [String(row.month), money(row.interest), money(row.regular), money(row.extra), money(row.lump), money(row.balance)]) }));
      };
      const showScenario = () => {
        const count = Math.ceil(r[scenario.value].months / 12);
        year.replaceChildren(...Array.from({ length: count }, (_, i) => h('option', { value: String(i + 1), text: `Year ${i + 1}` })));
        showYear();
      };
      scenario.addEventListener('change', showScenario); year.addEventListener('change', showYear);
      const csv = () => ['Scenario,Month,Interest,Regular,Extra,Lump sum,Balance', ...['baseline', 'accelerated'].flatMap(key => r[key].schedule.map(row => [key, row.month, ...[row.interest, row.regular, row.extra, row.lump, row.balance].map(v => v.toFixed(2))].join(',')))].join('\r\n') + '\r\n';
      detail.replaceChildren(h('h3', { text: 'Monthly repayment schedule', style: 'margin:20px 0 10px' }),
        h('div', { class: 'field-row' }, field({ label: 'Schedule scenario', control: scenario }), field({ label: 'Schedule year', control: year })), rows,
        h('p', { class: 'hint', text: 'CSV contains both complete schedules and sensitive loan figures. Keep it private. Each value is rounded independently; displayed values may not add exactly.' }),
        downloadButton(() => current === r ? csv() : '', 'loan-prepayment-schedules.csv', { label: 'Download schedules CSV', mime: 'text/csv;charset=utf-8', small: false }));
      showScenario();
    };
    const run = () => { try { const r = loanPrepaymentCalc(num(principal), num(rate), num(payment), num(extra), num(lump), num(month)); current = r;
      grid.set([{ label: 'Time saved (months)', value: String(r.monthsSaved), kind: 'good' }, { label: 'Interest saved', value: money(r.interestSaved), kind: 'good' }, { label: 'Baseline months', value: String(r.baseline.months) }, { label: 'With prepayment months', value: String(r.accelerated.months) }, { label: 'Baseline interest', value: money(r.baseline.interest) }, { label: 'With prepayment interest', value: money(r.accelerated.interest) }, { label: 'Baseline total paid', value: money(r.baseline.paid) }, { label: 'With prepayment total paid', value: money(r.accelerated.paid) }, { label: 'Extra monthly payments applied', value: money(r.accelerated.extraApplied) }, { label: 'Lump sum applied', value: money(r.accelerated.lumpApplied) }]);
      renderSchedule(r);
      status.set('Fixed rate and payment. Interest accrues monthly; extra and lump sum are paid after that month’s interest and regular payment. Payments are capped to the remaining balance. Fees, rate changes, tax and lender rounding excluded.', 'success');
    } catch (e) { current = null; grid.replaceChildren(); detail.replaceChildren(); status.set(e.message, 'error'); } };
    const invalidate = () => { current = null; grid.replaceChildren(); detail.replaceChildren(); status.set('Inputs changed. Calculate again.', 'info'); };
    [principal, rate, payment, extra, lump, month].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    root.append(h('p', { class: 'hint', text: 'Compare a fixed monthly payment against the same payment plus optional extra and lump-sum payments. Use your current balance, not the original loan amount.' }), h('div', { class: 'field-row' }, field({ label: 'Outstanding balance', control: principal }), field({ label: 'Annual rate (%)', control: rate }), field({ label: 'Monthly payment', control: payment }), field({ label: 'Extra every month', control: extra }), field({ label: 'One-time prepayment', control: lump }), field({ label: 'Prepayment month', control: month, hint: 'Month 1 is the first payment from now.' })), actionsRow(btn({ label: 'Calculate prepayment', icon: 'calculator', onClick: run })), grid, detail, status);
    shareState(root, [['principal', principal], ['rate', rate], ['payment', payment], ['extra', extra], ['lump', lump], ['month', month]], run);
  },

  'inflation-calculator'(root) {
    const amount = input({ type: 'number', step: 'any', value: '100000' }), rate = input({ type: 'number', step: 'any', value: '6' }), years = input({ type: 'number', step: 'any', value: '10' });
    const comparison = input({ type: 'number', step: 'any', placeholder: 'Optional, e.g. 8' });
    const grid = statsGrid(), status = statusLine(''), detail = h('div', {});
    let current = null;
    const run = () => { try {
      const a = num(amount), r = num(rate), y = num(years);
      const result = inflationCalc(a, r, y);
      const secondRate = optionalNum(comparison, null);
      const second = secondRate === null ? null : inflationCalc(a, secondRate, y);
      const timeline = inflationTimeline(a, r, y);
      const otherTimeline = second ? inflationTimeline(a, secondRate, y) : null;
      current = { timeline, otherTimeline, r, secondRate };
      grid.set([{ label: 'Equivalent future cost', value: money(result.futureCost) }, { label: 'Change in cost', value: money(result.increase) }, { label: 'Future money in today’s buying power', value: money(result.purchasingPower) }]);
      const rows = timeline.map((point, i) => [String(point.year), money(point.futureCost), money(point.purchasingPower), ...(second ? [money(otherTimeline[i].futureCost), money(otherTimeline[i].purchasingPower)] : [])]);
      const csv = () => ['Years,Primary rate percent,Primary future cost,Primary future amount in today’s buying power' + (second ? ',Comparison rate percent,Comparison future cost,Comparison future amount in today’s buying power' : ''), ...timeline.map((point, i) => [String(point.year), String(r), point.futureCost.toFixed(2), point.purchasingPower.toFixed(2), ...(second ? [String(secondRate), otherTimeline[i].futureCost.toFixed(2), otherTimeline[i].purchasingPower.toFixed(2)] : [])].join(','))].join('\r\n') + '\r\n';
      const snapshot = current;
      detail.replaceChildren(h('h3', { text: 'Projection over time', style: 'margin:20px 0 10px' }),
        h('p', { class: 'hint', text: `Primary rate: ${r}% per year${second ? `; comparison: ${secondRate}% per year` : ''}. Cost starts today; buying power treats the same entered amount as future money.` }),
        table({ headers: ['Years', 'Primary future cost', 'Primary buying power', ...(second ? ['Comparison future cost', 'Comparison buying power'] : [])], rows }),
        h('p', { class: 'hint', text: 'CSV contains your figures. Keep it private. Values are independently rounded to two decimals; fractional years use the annual factor raised to that fraction.' }),
        downloadButton(() => current === snapshot ? csv() : '', 'inflation-projection.csv', { label: 'Download projection CSV', mime: 'text/csv;charset=utf-8', small: false }));
      status.set('Constant assumed annual rates, compounded yearly; negative rates model deflation. Actual price changes vary. This is not historical CPI or an official forecast.', 'success');
    } catch (e) { current = null; grid.replaceChildren(); detail.replaceChildren(); status.set(e.message, 'error'); } };
    const invalidate = () => { current = null; grid.replaceChildren(); detail.replaceChildren(); status.set('Inputs changed. Calculate again.', 'info'); };
    [amount, rate, years, comparison].forEach(el => { el.addEventListener('input', invalidate); el.addEventListener('change', invalidate); });
    root.append(h('p', { class: 'hint', text: 'The amount is used in two separate examples: as today’s cost, and as a future amount whose buying power is expressed in today’s money. Use any currency.' }),
      h('div', { class: 'field-row' }, field({ label: 'Amount', control: amount }), field({ label: 'Annual inflation (%)', control: rate, hint: 'From -50% to 100%; negative means deflation.' }), field({ label: 'Years', control: years }), field({ label: 'Comparison rate (%) — optional', control: comparison })), actionsRow(btn({ label: 'Calculate inflation', icon: 'calculator', onClick: run })), grid, detail, status);
    shareState(root, [['amount', amount], ['rate', rate], ['years', years], ['comparison', comparison]], run);
  },

  'work-hours-calculator'(root) {
    const start = input({ type: 'time', value: '09:00' }), end = input({ type: 'time', value: '17:00' }), pause = input({ type: 'number', step: '1', value: '60' }), hourly = input({ type: 'number', step: 'any', value: '20' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = workHoursCalc(start.value, end.value, num(pause), num(hourly)); const clock = `${Math.floor(r.netMinutes / 60)}h ${String(r.netMinutes % 60).padStart(2, '0')}m`;
      grid.set([{ label: 'Paid time', value: clock, kind: 'good' }, { label: 'Decimal hours', value: r.decimalHours.toFixed(2) }, { label: 'Estimated gross pay', value: money(r.pay) }, { label: 'Shift span', value: `${r.grossMinutes} minutes` }]);
      status.set(`${r.overnight ? 'End is earlier than start: treated as next day. ' : 'Equal times mean a zero-length shift. '}Uses clock times, not calendar dates or daylight-saving changes. Pay excludes overtime, taxes and other deductions.`, 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Start time', control: start }), field({ label: 'End time', control: end }), field({ label: 'Unpaid break (minutes)', control: pause }), field({ label: 'Hourly rate (optional; use 0)', control: hourly })), actionsRow(btn({ label: 'Calculate work hours', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['start', start], ['end', end], ['break', pause], ['hourly', hourly]], run);
  },
  'profit-margin-calculator'(root) {
    const cost = input({ type: 'number', step: 'any', value: '60' }), revenue = input({ type: 'number', step: 'any', value: '100' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = profitMarginCalc(num(cost), num(revenue)); grid.set([{ label: 'Profit / loss', value: money(r.profit), kind: r.profit < 0 ? 'bad' : 'good' }, { label: 'Profit margin', value: r.margin === null ? 'Undefined (zero sales)' : `${r.margin.toFixed(2)}%` }, { label: 'Markup on cost', value: r.markup === null ? 'Undefined (zero cost)' : `${r.markup.toFixed(2)}%` }]); status.set('Margin divides profit by selling price; markup divides profit by cost. Include all relevant costs yourself; taxes and other expenses are not added automatically.', 'success'); } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Total cost', control: cost }), field({ label: 'Selling price / revenue', control: revenue })), actionsRow(btn({ label: 'Calculate profit margin', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['cost', cost], ['revenue', revenue]], run);
  },

  'final-grade-calculator'(root) {
    const current = input({ type: 'number', step: 'any', value: '86' });
    const target = input({ type: 'number', step: 'any', value: '88' });
    const weight = input({ type: 'number', step: 'any', value: '25' });
    const exam = input({ type: 'number', step: 'any', value: '80' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try {
      const r = finalGradeCalc(num(current), num(target), num(weight), num(exam));
      const required = r.required === null ? 'No effect' : r.required <= 0 ? '0% is enough' : r.required > 100 ? `${r.required.toFixed(2)}% (above 100%)` : `${r.required.toFixed(2)}%`;
      grid.set([{ label: 'Exam score needed', value: required }, { label: 'Overall with your exam score', value: `${r.overall.toFixed(2)}%`, kind: 'good' }, { label: 'Possible overall range', value: `${r.minimum.toFixed(2)}–${r.maximum.toFixed(2)}%` }]);
      status.set(r.required === null ? (r.targetMetWithoutExam ? 'The final has zero weight; your current grade already meets the target.' : 'The final has zero weight; it cannot change your current grade to reach the target.') : r.required > 100 ? 'Target exceeds the maximum without extra credit or a grading adjustment.' : 'Assumes current grade is the average of all work excluding the final. Check your syllabus for rounding and grading rules.', r.required > 100 ? 'warn' : 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Current grade (%)', control: current }), field({ label: 'Target grade (%)', control: target }), field({ label: 'Final exam weight (%)', control: weight }), field({ label: 'What-if exam score (%)', control: exam })), actionsRow(btn({ label: 'Calculate final grade', icon: 'calculator', onClick: run })), grid, status);
    for (const el of [current,target,weight,exam]) el.addEventListener('input',()=>{grid.replaceChildren();status.set('Inputs changed. Calculate again.','info');});
    const components = textarea({rows:4,value:'80, 30\n90, 45',placeholder:'score, course weight — one per line'});
    const componentGrid = statsGrid(), componentStatus = statusLine('');
    const clearComponents = () => {componentGrid.replaceChildren();componentStatus.set('Coursework changed. Calculate again.','info');};
    components.addEventListener('input',clearComponents);
    const calculateComponents = (apply = false) => {try {
      const r = completedGradeComponents(components.value);
      componentGrid.set([{label:'Completed coursework average',value:`${r.average.toFixed(4)}%`},{label:'Completed course weight',value:`${r.completedWeight}%`},{label:'Remaining course weight',value:`${r.remainingWeight}%`}]);
      if (apply) {
        current.value=String(Number(r.average.toFixed(10)));weight.value=String(r.remainingWeight);
        current.dispatchEvent(new window.Event('input',{bubbles:true}));weight.dispatchEvent(new window.Event('input',{bubbles:true}));
        run();
      }
      componentStatus.set(apply ? 'Applied the weighted average and remaining weight above. The what-if score represents all remaining work combined.' : 'Calculated only. Apply to use this average and remaining weight in the final-grade calculator above.', 'success');
    } catch(e){componentGrid.replaceChildren();componentStatus.set(e.message,'error');}};
    root.append(h('h2',{text:'Calculate current grade from coursework'}),h('p',{class:'hint',text:'Enter one completed component per line as score percentage, weight percentage of the entire course. These must be separate, non-overlapping course weights. The remaining weight is treated as one combined final or set of tasks.'}),
      field({label:'Completed scores and course weights',control:components,hint:'Example: 80, 30 means score 80% on work worth 30% of the whole course. Up to 50 rows; 6 decimal places.'}),
      actionsRow(btn({label:'Calculate average',variant:'secondary',onClick:()=>calculateComponents(false)}),btn({label:'Apply to final grade',onClick:()=>calculateComponents(true)})),componentGrid,componentStatus,
      h('p',{class:'hint',text:'Does not model letter grades, nested categories, dropped work, extra credit or institution-specific rounding. Verify your syllabus. Only the main calculator inputs are included in optional share links; coursework rows are not shared.'}));
    shareState(root, [['current', current], ['target', target], ['weight', weight], ['exam', exam]], run);
  },
  'savings-goal-calculator'(root) {
    const goal = input({ type: 'number', value: '100000' }), initial = input({ type: 'number', value: '10000' }), rate = input({ type: 'number', step: 'any', value: '0' }), months = input({ type: 'number', step: '1', value: '12' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = savingsGoalCalc(num(goal), num(initial), num(rate), num(months));
      grid.set([{ label: 'Monthly savings needed', value: money(r.payment), kind: 'good' }, { label: 'Projected final balance', value: money(r.final) }, { label: 'New contributions', value: money(r.contributed) }, { label: 'Estimated growth', value: money(r.growth) }]);
      status.set('Fixed annual return divided by 12, compounded monthly; deposits at month end. Taxes, fees, inflation and variable returns are excluded.', 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Target amount', control: goal }), field({ label: 'Current savings', control: initial }), field({ label: 'Annual return (%)', control: rate }), field({ label: 'Months to goal', control: months })), actionsRow(btn({ label: 'Calculate savings goal', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['goal', goal], ['initial', initial], ['rate', rate], ['months', months]], run);
  },
  'swp-calculator'(root) {
    const initial = input({ type: 'number', value: '100000' }), withdrawal = input({ type: 'number', value: '10000' }), rate = input({ type: 'number', step: 'any', value: '0' }), months = input({ type: 'number', step: '1', value: '12' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = swpCalc(num(initial), num(withdrawal), num(rate), num(months));
      grid.set([{ label: 'Remaining balance', value: money(r.balance), kind: r.depletedMonth === null ? 'good' : 'warn' }, { label: 'Total withdrawn', value: money(r.withdrawn) }, { label: 'Estimated growth', value: money(r.growth) }, { label: 'Depleted in month', value: r.depletedMonth === null ? 'Not in this period' : String(r.depletedMonth) }]);
      status.set(r.depletedMonth !== null && r.depletedMonth > 0 ? `Corpus exhausted in month ${r.depletedMonth}; last withdrawal was ${money(r.lastWithdrawal)}. Fixed monthly return is applied before withdrawal; taxes and fees excluded.` : 'Fixed annual return divided by 12 is applied monthly before withdrawal. Actual returns vary; taxes, fees and inflation are excluded.', r.depletedMonth !== null ? 'warn' : 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Starting corpus', control: initial }), field({ label: 'Monthly withdrawal', control: withdrawal }), field({ label: 'Annual return (%)', control: rate }), field({ label: 'Projection months', control: months })), actionsRow(btn({ label: 'Calculate SWP', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['initial', initial], ['withdrawal', withdrawal], ['rate', rate], ['months', months]], run);
  },
  'electricity-cost-calculator'(root) {
    const watts = input({ type: 'number', value: '1000' }), hours = input({ type: 'number', step: 'any', value: '2' }), days = input({ type: 'number', value: '30' }), rate = input({ type: 'number', step: 'any', value: '8' }), fixed = input({ type: 'number', step: 'any', value: '0' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = electricityCostCalc(num(watts), num(hours), num(days), num(rate), num(fixed));
      grid.set([{ label: 'Energy (kWh / units)', value: r.units.toFixed(2) }, { label: 'Energy charge', value: money(r.energyCost) }, { label: 'Estimated total', value: money(r.total), kind: 'good' }]);
      status.set('Uses one flat price per kWh and a user-entered fixed charge. Real bills can include slabs, taxes, subsidies and variable appliance power.', 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Power (watts)', control: watts }), field({ label: 'Hours per day', control: hours }), field({ label: 'Days', control: days }), field({ label: 'Price per kWh / unit', control: rate }), field({ label: 'Fixed charge for period', control: fixed })), actionsRow(btn({ label: 'Calculate electricity cost', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['watts', watts], ['hours', hours], ['days', days], ['rate', rate], ['fixed', fixed]], run);
  },
  'fuel-cost-calculator'(root) {
    const distance = input({ type: 'number', step: 'any', value: '100' }), mileage = input({ type: 'number', step: 'any', value: '20' }), price = input({ type: 'number', step: 'any', value: '100' }), trips = input({ type: 'number', value: '2' }), people = input({ type: 'number', value: '1' });
    const grid = statsGrid(), status = statusLine('');
    const run = () => { try { const r = fuelCostCalc(num(distance), num(mileage), num(price), num(trips), num(people));
      grid.set([{ label: 'Total distance (km)', value: r.totalDistance.toFixed(2) }, { label: 'Fuel needed (litres)', value: r.litres.toFixed(2) }, { label: 'Total fuel cost', value: money(r.total), kind: 'good' }, { label: 'Cost per person', value: money(r.perPerson) }]);
      status.set('Trips multiplies the entered distance: use 2 for a return journey if distance is one-way. Tolls, parking and changes in mileage are excluded.', 'success');
    } catch (e) { grid.replaceChildren(); status.set(e.message, 'error'); } };
    root.append(h('div', { class: 'field-row' }, field({ label: 'Distance per trip (km)', control: distance }), field({ label: 'Mileage (km per litre)', control: mileage }), field({ label: 'Fuel price per litre', control: price }), field({ label: 'Number of trips', control: trips }), field({ label: 'People sharing', control: people })), actionsRow(btn({ label: 'Calculate fuel cost', icon: 'calculator', onClick: run })), grid, status);
    clearOnEdit(root, status, grid);
    shareState(root, [['distance', distance], ['mileage', mileage], ['price', price], ['trips', trips], ['people', people]], run);
  },

  'hra-calculator'(root) {
    const basic = input({ type: 'number', step: 'any', value: '50000' });
    const hra = input({ type: 'number', step: 'any', value: '20000' });
    const rent = input({ type: 'number', step: 'any', value: '20000' });
    const year = select({ options: [{v:'2026',t:'TY 2026–27 (Income-tax Rules 2026)'},{v:'2025',t:'FY 2025–26 (AY 2026–27)'}], value:'2026' });
    const city = select({ options: [{ v: 'metro', t: 'Delhi, Mumbai, Kolkata, Chennai' }, {v:'metro-added',t:'Hyderabad, Pune, Ahmedabad, Bengaluru'}, { v: 'nonmetro', t: 'Any other location' }], value: 'metro' });
    const grid = statsGrid();
    const status = statusLine('');
    const breakdown = h('div', {});
    const inr = (v) => `₹${money(v)}`;
    const labels = {
      actualHra: 'Actual HRA received',
      rentOverTenPercent: 'Rent paid minus 10% of basic + DA',
      salaryCap: '50% / 40% of eligible salary',
    };
    const run = () => {
      try {
        const metro = city.value === 'metro' || (city.value === 'metro-added' && year.value === '2026');
        // Income-tax Rules 2026, r.279 adds four residential locations to the
        // 50% calculation from 1 April 2026; FY25-26 uses the prior four.
        const r = hraCalc({
          salaryBasicDaAnnual: num(basic) * 12,
          hraReceivedAnnual: num(hra) * 12,
          rentPaidAnnual: num(rent) * 12,
          metro,
        });
        grid.set([
          { label: 'Exempt HRA (year)', value: inr(r.exempt), kind: 'good' },
          { label: 'Exempt HRA (month)', value: inr(r.exempt / 12) },
          { label: 'Taxable HRA (year)', value: inr(r.taxable), kind: r.taxable ? 'warn' : 'good' },
          { label: 'Limit that decided it', value: labels[r.limitingFactor] },
        ]);
        breakdown.replaceChildren(
          h('h3', { text: 'The three HRA limits', style: 'margin:20px 0 10px' }),
          table({ headers: ['Limit', 'Annual amount', 'Result'], rows: [
            ['Actual HRA received', inr(r.actualHra), r.limitingFactor === 'actualHra' ? 'Lowest ✓' : '—'],
            ['Rent paid − 10% of basic + DA', inr(r.rentOverTenPercent), r.limitingFactor === 'rentOverTenPercent' ? 'Lowest ✓' : '—'],
            [metro ? '50% of eligible salary' : '40% of eligible salary', inr(r.salaryCap), r.limitingFactor === 'salaryCap' ? 'Lowest ✓' : '—'],
          ] }));
        status.set('Old-regime estimate for the selected year, assuming the entered amounts are constant over twelve months and rent is actually paid for a home you occupy. The lowest of the three limits is exempt. Adjust for actual occupation periods and the applicable statutory salary definition; no exemption in the new regime.', 'info');
      } catch (e) { grid.replaceChildren(); breakdown.replaceChildren(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Monthly basic + DA (₹)', control: basic }),
        field({ label: 'Monthly HRA received (₹)', control: hra }),
        field({ label: 'Monthly rent paid (₹)', control: rent }),
        field({ label: 'City type', control: city, hint: 'Four additional locations qualify for the 50% cap from Tax Year 2026–27.' }),
        field({ label: 'Tax period', control: year })),
      actionsRow(btn({ label: 'Calculate HRA exemption', icon: 'receipt', onClick: run })), grid, breakdown, status);
    clearOnEdit(root, status, grid, breakdown);
    shareState(root, [['basic', basic], ['hra', hra], ['rent', rent], ['city', city], ['year', year]], run);
  },

  'mortgage-calculator'(root) {
    const currency = select({
      options: [
        { v: '$', t: 'USD ($)' }, { v: '€', t: 'EUR (€)' }, { v: '£', t: 'GBP (£)' },
        { v: 'C$', t: 'CAD (C$)' }, { v: 'A$', t: 'AUD (A$)' }, { v: '₹', t: 'INR (₹)' },
      ],
      value: '$',
    });
    const price = input({ type: 'number', value: '420000', min: '1', step: 'any' });
    const down = input({ type: 'number', value: '20', min: '0', step: 'any' });
    const downMode = segControl({
      ariaLabel: 'Down payment unit',
      options: [{ v: 'percent', t: '% of price' }, { v: 'amount', t: 'Fixed amount' }],
      value: 'percent',
      onChange: () => run(),
    });
    const rate = input({ type: 'number', value: '6.5', min: '0', max: '40', step: 'any' });
    const years = input({ type: 'number', value: '30', min: '1', max: '50', step: '1' });
    const taxAnnual = input({ type: 'number', value: '4800', min: '0', step: 'any' });
    const insAnnual = input({ type: 'number', value: '1500', min: '0', step: 'any' });
    const hoaMonthly = input({ type: 'number', value: '0', min: '0', step: 'any' });

    const grid = statsGrid();
    const breakdownBar = h('div', { class: 'mortgage-bar-wrap' });
    const scheduleWrap = h('div');
    const status = statusLine('Enter home price, down payment, interest rate and loan term to see monthly PITI costs and amortization.');
    let lastCsv = '';
    let lastSummary = '';

    const fmtCurr = (n) => `${currency.value}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtWhole = (n) => `${currency.value}${Math.round(n).toLocaleString('en-US')}`;

    const run = () => {
      try {
        const res = mortgageCalc({
          homePrice: num(price),
          downPayment: num(down),
          downPaymentMode: downMode.getValue(),
          annualRate: num(rate),
          years: num(years),
          propertyTaxAnnual: optionalNum(taxAnnual),
          insuranceAnnual: optionalNum(insAnnual),
          hoaMonthly: optionalNum(hoaMonthly),
        });
        grid.set([
          { label: 'Est. monthly total', value: fmtCurr(res.monthlyTotal), kind: 'good' },
          { label: 'Principal & interest', value: fmtCurr(res.monthlyPI) },
          { label: 'Loan amount', value: fmtWhole(res.loanAmount) },
          { label: 'Total interest', value: fmtWhole(res.totalInterest), kind: 'warn' },
          { label: 'Total loan payments', value: fmtWhole(res.totalLoanPayments) },
        ]);

        const totalM = res.monthlyTotal || 1;
        const segments = [
          { label: 'Principal & interest', value: res.monthlyPI, cls: 'seg-pi' },
          { label: 'Property tax', value: res.monthlyTax, cls: 'seg-tax' },
          { label: 'Home insurance', value: res.monthlyInsurance, cls: 'seg-ins' },
          { label: 'HOA fees', value: res.monthlyHoa, cls: 'seg-hoa' },
        ].filter((s) => s.value > 0);

        breakdownBar.replaceChildren(
          h('div', { class: 'mortgage-bar', role: 'img', 'aria-label': 'Monthly payment composition' },
            ...segments.map((s) => h('span', { class: `mortgage-seg ${s.cls}`, style: `width:${((s.value / totalM) * 100).toFixed(2)}%`, title: `${s.label}: ${fmtCurr(s.value)}` }))),
          h('div', { class: 'mortgage-legend' },
            ...segments.map((s) => h('span', { class: 'mortgage-legend-item' },
              h('span', { class: `mortgage-swatch ${s.cls}`, 'aria-hidden': 'true' }),
              `${s.label}: `,
              h('strong', { text: fmtCurr(s.value) }),
              ` (${((s.value / totalM) * 100).toFixed(1)}%)`)))
        );

        const rows = res.yearlySchedule.map((r) => [
          `Year ${r.year}`,
          fmtWhole(r.principalPaid),
          fmtWhole(r.interestPaid),
          fmtWhole(r.endingBalance),
        ]);
        scheduleWrap.replaceChildren(
          h('h3', { text: 'Year-by-year amortization schedule', style: 'margin:20px 0 10px' }),
          table({ headers: ['Year', 'Principal paid', 'Interest paid', 'Remaining balance'], rows })
        );

        lastCsv = [
          'Year,Principal Paid,Interest Paid,Remaining Balance',
          ...res.yearlySchedule.map((r) => `${r.year},${r.principalPaid.toFixed(2)},${r.interestPaid.toFixed(2)},${r.endingBalance.toFixed(2)}`),
        ].join('\n');
        lastSummary = [
          `Home Price: ${fmtWhole(res.homePrice)}`,
          `Down Payment: ${fmtWhole(res.downPaymentAmount)} (${res.downPaymentPercent.toFixed(1)}%)`,
          `Loan Amount: ${fmtWhole(res.loanAmount)} (LTV ${res.ltvPercent.toFixed(1)}%)`,
          `Interest Rate: ${res.annualRate}% for ${res.years} years`,
          `Monthly P&I: ${fmtCurr(res.monthlyPI)}`,
          `Monthly Tax + Insurance + HOA: ${fmtCurr(res.monthlyTax + res.monthlyInsurance + res.monthlyHoa)}`,
          `Estimated Monthly Total: ${fmtCurr(res.monthlyTotal)}`,
          `Total Interest Paid: ${fmtWhole(res.totalInterest)}`,
        ].join('\n');

        const pmiHint = res.ltvPercent > 80 ? ' Note: Down payment is under 20% (LTV > 80%), so many lenders add private mortgage insurance (PMI).' : '';
        status.set(`Down payment: ${fmtWhole(res.downPaymentAmount)} (${res.downPaymentPercent.toFixed(1)}%) · LTV: ${res.ltvPercent.toFixed(1)}%.${pmiHint}`, 'success');
      } catch (e) {
        lastCsv = ''; lastSummary = '';
        grid.replaceChildren(); breakdownBar.replaceChildren(); scheduleWrap.replaceChildren();
        status.set(e.message, 'error');
      }
    };

    const quickTerms = h('div', { class: 'action-row' },
      h('span', { class: 'hint', text: 'Common terms:' }),
      ...[15, 20, 30].map((yr) => btn({ label: `${yr} yr`, variant: 'secondary', onClick: () => { years.value = String(yr); run(); } }))
    );

    [currency, price, down, rate, years, taxAnnual, insAnnual, hoaMonthly].forEach((el) => {
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    });

    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Currency', control: currency }),
        field({ label: 'Home price', control: price }),
        field({ label: 'Down payment', control: down }),
        field({ label: 'Down payment mode', control: downMode })),
      h('div', { class: 'field-row' },
        field({ label: 'Interest rate (% / year)', control: rate }),
        field({ label: 'Loan term (years)', control: years }),
        field({ label: 'Property tax / year', control: taxAnnual }),
        field({ label: 'Home insurance / year', control: insAnnual }),
        field({ label: 'HOA fees / month', control: hoaMonthly })),
      quickTerms,
      actionsRow(
        btn({ label: 'Calculate mortgage', icon: 'bank', onClick: run }),
        downloadButton(() => lastCsv, 'mortgage-amortization.csv', { label: 'Download CSV schedule', mime: 'text/csv;charset=utf-8', small: false }),
        downloadButton(() => lastSummary, 'mortgage-summary.txt', { label: 'Download summary', mime: 'text/plain;charset=utf-8', small: false })
      ),
      grid, breakdownBar, status, scheduleWrap
    );
    shareState(root, [
      ['currency', currency], ['price', price], ['down', down], ['downMode', { get: () => downMode.getValue(), set: v => downMode.setValue(v) }],
      ['rate', rate], ['years', years], ['tax', taxAnnual], ['ins', insAnnual], ['hoa', hoaMonthly],
    ], run);
  },

  'salary-calculator'(root) {
    const currency = select({
      ariaLabel: 'Currency',
      options: [
        { v: '$', t: 'USD ($)' },
        { v: '€', t: 'EUR (€)' },
        { v: '£', t: 'GBP (£)' },
        { v: 'C$', t: 'CAD (C$)' },
        { v: 'A$', t: 'AUD (A$)' },
        { v: '₹', t: 'INR (₹)' },
      ],
      value: '$',
    });
    const amount = input({ type: 'number', min: '0', step: 'any', value: '45', placeholder: 'e.g. 45 or 85000' });
    const period = select({
      ariaLabel: 'Pay period',
      options: [
        { v: 'hourly', t: 'Hourly' },
        { v: 'daily', t: 'Daily' },
        { v: 'weekly', t: 'Weekly' },
        { v: 'biweekly', t: 'Bi-weekly (2 weeks)' },
        { v: 'monthly', t: 'Monthly' },
        { v: 'annual', t: 'Annual' },
      ],
      value: 'hourly',
    });
    const hoursPerWeek = input({ type: 'number', min: '1', max: '168', step: 'any', value: '40' });
    const daysPerWeek = input({ type: 'number', min: '1', max: '7', step: 'any', value: '5' });
    const holidaysPerYear = input({ type: 'number', min: '0', max: '120', step: 'any', value: '10' });
    const vacationDays = input({ type: 'number', min: '0', max: '120', step: 'any', value: '15' });

    const grid = statsGrid();
    const tableWrap = h('div');
    const status = statusLine('Enter any pay amount and period to convert between hourly, daily, weekly, bi-weekly, monthly and annual gross compensation.');
    let lastCsv = '';

    const fmtCur = (n) => `${currency.value}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const run = () => {
      try {
        const res = salaryConvert({
          amount: num(amount),
          period: period.value,
          hoursPerWeek: num(hoursPerWeek),
          daysPerWeek: num(daysPerWeek),
          holidaysPerYear: optionalNum(holidaysPerYear),
          vacationDays: optionalNum(vacationDays),
        });
        grid.set([
          { label: 'Annual (unadjusted)', value: fmtCur(res.unadjusted.annual), kind: 'good' },
          { label: 'Monthly', value: fmtCur(res.unadjusted.monthly) },
          { label: 'Bi-weekly', value: fmtCur(res.unadjusted.biweekly) },
          { label: 'Hourly rate', value: fmtCur(res.unadjusted.hourly) },
        ]);
        const rows = [
          ['Hourly', fmtCur(res.unadjusted.hourly), fmtCur(res.adjusted.hourly)],
          ['Daily', fmtCur(res.unadjusted.daily), fmtCur(res.adjusted.daily)],
          ['Weekly', fmtCur(res.unadjusted.weekly), fmtCur(res.adjusted.weekly)],
          ['Bi-weekly', fmtCur(res.unadjusted.biweekly), fmtCur(res.adjusted.biweekly)],
          ['Monthly', fmtCur(res.unadjusted.monthly), fmtCur(res.adjusted.monthly)],
          ['Annual', fmtCur(res.unadjusted.annual), fmtCur(res.adjusted.annual)],
        ];
        tableWrap.replaceChildren(
          h('h3', { text: 'Full compensation breakdown (gross)', style: 'margin:18px 0 10px' }),
          table({ headers: ['Pay period', 'Unadjusted (52 wks)', 'Adjusted (after unpaid days off)'], rows })
        );
        lastCsv = [
          'Period,Unadjusted,Adjusted',
          ...rows.map((r) => `${r[0]},"${r[1]}","${r[2]}"`),
        ].join('\n');
        status.set(`Based on ${fmtNumber(res.hoursPerWeek)} hrs/week (${fmtNumber(res.daysPerWeek)} days/week) and ${fmtNumber(res.unpaidDaysOff)} unpaid holidays/vacation days (${fmtNumber(res.workingDaysAdjusted)} working days/year). Gross pay before taxes.`, 'success');
      } catch (e) {
        lastCsv = '';
        grid.replaceChildren();
        tableWrap.replaceChildren();
        status.set(e.message, 'error');
      }
    };

    [currency, amount, period, hoursPerWeek, daysPerWeek, holidaysPerYear, vacationDays].forEach((el) => {
      el.addEventListener('input', run);
      el.addEventListener('change', run);
    });

    root.append(
      h('div', { class: 'field-row' },
        field({ label: 'Currency', control: currency }),
        field({ label: 'Pay amount', control: amount }),
        field({ label: 'Pay period', control: period })),
      h('div', { class: 'field-row' },
        field({ label: 'Hours per week', control: hoursPerWeek }),
        field({ label: 'Days per week', control: daysPerWeek }),
        field({ label: 'Unpaid holidays / year', control: holidaysPerYear }),
        field({ label: 'Unpaid vacation days / year', control: vacationDays })),
      actionsRow(
        btn({ label: 'Calculate salary', icon: 'coins', onClick: run }),
        downloadButton(() => lastCsv, 'salary-breakdown.csv', { label: 'Download CSV', mime: 'text/csv;charset=utf-8', small: false })
      ),
      grid,
      tableWrap,
      status
    );
    shareState(root, [
      ['currency', currency], ['amount', amount], ['period', period],
      ['hpw', hoursPerWeek], ['dpw', daysPerWeek], ['hol', holidaysPerYear], ['vac', vacationDays],
    ], run);
    run();
  },
};

export function salaryConvert({ amount, period = 'hourly', hoursPerWeek = 40, daysPerWeek = 5, holidaysPerYear = 0, vacationDays = 0 }) {
  if (!isFin(amount) || amount <= 0 || amount > 1e10) throw new Error('Enter a pay amount greater than 0.');
  if (!isFin(hoursPerWeek) || hoursPerWeek <= 0 || hoursPerWeek > 168) throw new Error('Hours per week must be between 0 and 168.');
  if (!isFin(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) throw new Error('Days per week must be between 1 and 7.');
  if (!isFin(holidaysPerYear) || holidaysPerYear < 0 || !isFin(vacationDays) || vacationDays < 0) {
    throw new Error('Holidays and vacation days cannot be negative.');
  }
  const totalWorkingDays = daysPerWeek * 52;
  const unpaidDaysOff = holidaysPerYear + vacationDays;
  if (unpaidDaysOff >= totalWorkingDays) throw new Error('Unpaid days off must be fewer than total working days in a year.');

  const hoursPerDay = hoursPerWeek / daysPerWeek;
  if (hoursPerDay > 24) throw new Error('Hours per workday cannot exceed 24.');
  const annualHours = hoursPerWeek * 52;
  let hourly;
  switch (period) {
    case 'hourly': hourly = amount; break;
    case 'daily': hourly = amount / hoursPerDay; break;
    case 'weekly': hourly = amount / hoursPerWeek; break;
    case 'biweekly': hourly = amount / (hoursPerWeek * 2); break;
    case 'monthly': hourly = (amount * 12) / annualHours; break;
    case 'annual': hourly = amount / annualHours; break;
    default: throw new Error('Select a valid pay period.');
  }

  const unadjustedAnnual = hourly * annualHours;
  if (!Number.isFinite(hourly) || !Number.isFinite(unadjustedAnnual)) throw new Error('Result is outside the supported numeric range.');
  const workingDaysAdjusted = totalWorkingDays - unpaidDaysOff;
  const ratio = workingDaysAdjusted / totalWorkingDays;
  const adjustedAnnual = unadjustedAnnual * ratio;

  const pack = (ann) => ({
    hourly: ann / annualHours,
    daily: ann / totalWorkingDays,
    weekly: ann / 52,
    biweekly: ann / 26,
    monthly: ann / 12,
    annual: ann,
  });

  return {
    hoursPerWeek,
    daysPerWeek,
    unpaidDaysOff,
    workingDaysAdjusted,
    unadjusted: pack(unadjustedAnnual),
    adjusted: {
      hourly,
      daily: hourly * hoursPerDay,
      weekly: adjustedAnnual / 52,
      biweekly: adjustedAnnual / 26,
      monthly: adjustedAnnual / 12,
      annual: adjustedAnnual,
    },
  };
}

export function mortgageCalc({ homePrice, downPayment = 0, downPaymentMode = 'percent', annualRate = 0, years = 30, propertyTaxAnnual = 0, insuranceAnnual = 0, hoaMonthly = 0 }) {
  if (!isFin(homePrice) || homePrice <= 0 || homePrice > 1e10) throw new Error('Home price must be greater than 0 and up to 10 billion.');
  if (!isFin(downPayment) || downPayment < 0) throw new Error('Down payment cannot be negative.');
  if (!isFin(annualRate) || annualRate < 0 || annualRate > 40) throw new Error('Annual interest rate must be between 0% and 40%.');
  if (!Number.isInteger(years) || years < 1 || years > 50) throw new Error('Loan term must be a whole number of years between 1 and 50.');
  if (!isFin(propertyTaxAnnual) || propertyTaxAnnual < 0 || !isFin(insuranceAnnual) || insuranceAnnual < 0 || !isFin(hoaMonthly) || hoaMonthly < 0) {
    throw new Error('Property tax, home insurance and HOA fees cannot be negative.');
  }
  if (!['percent', 'amount'].includes(downPaymentMode)) throw new Error('Select a valid down payment unit.');
  const downPaymentAmount = downPaymentMode === 'percent' ? (homePrice * downPayment) / 100 : downPayment;
  if (downPaymentAmount >= homePrice) throw new Error('Down payment must be less than the home price.');
  const loanAmount = homePrice - downPaymentAmount;
  const downPaymentPercent = (downPaymentAmount / homePrice) * 100;
  const ltvPercent = (loanAmount / homePrice) * 100;
  // Share the stable EMI engine for near-zero rates and very long terms.
  const {emi: monthlyPI, totalInterest, total: totalLoanPayments, schedule} = emiCalc(loanAmount, annualRate, years * 12);
  const monthlyTax = propertyTaxAnnual / 12;
  const monthlyInsurance = insuranceAnnual / 12;
  const monthlyHoa = hoaMonthly;
  const monthlyTotal = monthlyPI + monthlyTax + monthlyInsurance + monthlyHoa;
  if (!Number.isFinite(monthlyTotal)) throw new Error('Payment is outside the supported numeric range.');
  const yearlySchedule = Array.from({ length: years }, (_, i) => {
    const payments = schedule.slice(i * 12, (i + 1) * 12);
    return { year: i + 1, principalPaid: payments.reduce((sum, r) => sum + r.principal, 0),
      interestPaid: payments.reduce((sum, r) => sum + r.interest, 0), endingBalance: payments.at(-1).balance };
  });
  return {
    homePrice, downPaymentAmount, downPaymentPercent, loanAmount, ltvPercent,
    annualRate, years, monthlyPI, monthlyTax, monthlyInsurance, monthlyHoa,
    monthlyTotal, totalInterest, totalLoanPayments, yearlySchedule,
  };
}

export function mount(id) { mountTool(id, defs); }
export const __test = { pctOf, pctWhat, pctChange, discountCalc, ageCalc, bmiCalc, gstCalc, emiCalc, tipCalc, compoundInterest, simpleInterest, sipCalc, ppfCalc, fdCalc, incomeTaxIndia, rdCalc, cagrCalc, gratuityCalc, npsCalc, epfCalc, hraCalc, finalGradeCalc, savingsGoalCalc, swpCalc, electricityCostCalc, fuelCostCalc, loanPrepaymentCalc, inflationCalc, workHoursCalc, profitMarginCalc, budget503020, emergencyFund, debtToIncome, breakEven, mortgageCalc, salaryConvert };
