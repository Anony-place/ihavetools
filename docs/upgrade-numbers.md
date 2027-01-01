# Numerical and education tools — major upgrade audit

Scope: all 76 registry pages whose engines are calculators, converters, math,
datetime, student, or planning. This is a functional correctness audit, not a
certification of regulated calculations. No production data was mocked. The
sample inputs are test fixtures and editable calculator assumptions, not live
market, payroll, medical or government data.

## Concrete corrections

- **Income tax (FY 2025–26 / AY 2026–27 and current TY 2026–27)**: removed an incorrect
  old-regime Section 87A marginal-relief calculation. On ₹5,00,001 old-regime
  taxable ordinary income (resident individual below 60), the estimated tax
  including cess is ₹13,000.208 rather than ₹1.04. The new-regime marginal
  relief and separate surcharge marginal-relief logic remain. Added a dated
  current TY 2026–27 option (default), whose ordinary slabs, rebate, surcharge
  and standard deduction match the previous period under Income-tax Act 2025
  sections 19, 156 and 202 and Finance Act 2026; labels reflect the selected
  law. Special-rate income, detailed deduction limits/eligibility and final
  statutory rounding are explicitly excluded.
- **HRA**: explicit tax period selection applies the 50% limit to Hyderabad,
  Pune, Ahmedabad and Bengaluru as well as the original four locations from
  TY 2026–27 under Rule 279 of the Income-tax Rules 2026. The previous
  FY 2025–26 retains the original four-city rule. The calculation assumes
  constant monthly eligible salary, HRA and rent for a full year.
- **EPF**: the EPS diversion cap is now a visible, editable assumption.
  Defaults to ₹2,082.50 before payroll rounding (8.33% × ₹25,000, the wage
  ceiling effective 17 September 2026). Older scenarios can enter ₹1,250,
  and non-EPS situations can enter zero if applicable. The engine's historical
  default remains backward compatible; the UI explicitly passes its cap.
  Interest 8.25% is a dated editable assumption for FY 2025–26, not a live
  or guaranteed rate. Contribution wage base is user-entered.
- **Gratuity**: capped regular monthly-rated statutory model at ₹20 lakh,
  shows the uncapped formula amount when needed, validates whole service
  years/months, clarifies current statutory wage definition and general
  five-year service threshold rather than certifying eligibility. Fixed-term
  employee, death/disability, and other cases and better contractual terms
  require separate consideration.
- **BMI**: explicitly adult (20+) screening, not diagnosis; uses the
  unrounded BMI for classification and displays extra precision near a category
  boundary; healthy interval has an exclusive BMI 25 upper boundary. Rejects
  negative/invalid/fractional feet or out-of-range inches.
- **Discounts and percentages**: zero-discount and zero-price cases work;
  negative discounts/tax and out-of-range inputs fail clearly instead of
  disappearing from calculation. Percentage UI preserves correct label
  associations; arithmetic rejects non-finite results and avoids an
  intermediate overflow. Old outputs disappear when editing inputs.
- **Mortgage, salary and investment calculations**: mortgage amortization
  uses the stable shared reducing-balance EMI engine (near-zero rates and
  long terms); fixed down-payment vs percentage mode is included in shared
  links. Fractional loan term is not silently rounded; salary rejects an
  impossible >24-hour workday; lumpsum rejects missing principal; NPS/EPF/HRA
  reject non-finite monetary values and ages aren't silently truncated.
- **Calculator UX**: 16 additional calculators now immediately invalidate stale
  figures and breakdowns on input changes, rather than showing old results
  alongside new inputs.
- **Statistics**: compensated sums preserve tiny meaningful observations
  alongside large cancelling values, including weighted sums.
- **Time and timer**: Pomodoro daily logs use the browser's local calendar
  date; invalid durations are rejected instead of silently clamped; keyboard
  shortcuts don't override focused interactive controls; malformed local
  history is ignored. Duration rows reject a browser-invalid number instead
  of defaulting it to zero. Gregorian date addition is verified using
  date-only ISO output in IST as well as the legacy local-date wrapper.
- **Other conversions and planning**: inspected fixed conversion factors
  and clearly labeled estimates; no fake live data detected across these
  deterministic tools. No change for already-correct core workflows.

## Primary references (checked 1 January 2027)

- [Income Tax Department: AY 2026–27 rates and rebate](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1)
- [Notified Income-tax Rules 2026, Rule 279](https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-03/En-Notified-IT-Rules-2026-20-03-2026.pdf#page=244)
- [Finance Ministry 2026 Budget memo, ordinary slabs/surcharge](https://www.indiabudget.gov.in/doc/memo.pdf#page=9)
- [Income-tax Act 2025 as amended by Finance Act 2026, Section 19](https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf#page=46)
- [Income Tax Department: TY 2026–27 computation and Section 156 rebates](https://www.incometaxindia.gov.in/documents/d/guest/faqs-on-computation-of-tax-1#page=5)
- [Income Tax Department: Section 87A](https://wm.incometaxindia.gov.in/w/section-87a-24)
- [PIB: ₹25,000 EPF/EPS wage ceiling](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2314111&lang=1&reg=48)
- [PIB: 2026 social security scheme and 8.25% EPF rate FY 2025–26](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2357709&lang=2&reg=48)
- [Labour Ministry November 2026 FAQ, items 121, 128–131 (wage definitions and gratuity cap)](https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf)
- [Labour Ministry March 2026 labour-code FAQ, fixed-term employees](https://www.labour.gov.in/static/uploads/2026/03/a4ccf4c6d97c4f1f36a6d83f8c64213d.pdf)
- [India Post PPF scheme details](https://www.indiapost.gov.in/banking-services/savings?card_title=Public+Provident+Fund)
- [CDC: adult BMI categories](https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html)

## Test method

Run `node scripts/test-upgrade-numbers.mjs`: each of the 76 real generated
tool pages is loaded into a DOM, its actual production engine mounted,
non-default input values entered, a user-action button clicked, a known
output checked, then invalid input checked for error/warning. The timer
actually counts down for 1+ second. Registry coverage is asserted so new
tools in these six engines cannot quietly skip the audit. Additional
independent pure-engine boundary and precision assertions test the fixed
bugs. Optional `CHROMIUM_PATH=/path/to/chromium node scripts/test-upgrade-numbers.mjs`
runs a second pass through a real local browser with actual page navigation
and interactions in mobile viewport, IST timezone.

## Verified results (final run)

- 76/76 DOM input/output and invalid-input interactions passed.
- All independent pure-function edge assertions passed.
- 76/76 real Chromium mobile interactions passed, including both historical
  and current tax/HRA options, with zero browser page errors.
- Zero unexpected DOM errors. Pomodoro real elapsed-time countdown tested.
- These tests are reproducible samples, not an exhaustive proof of correct
  behavior for every possible input, browser, financial circumstance, or
  hardware/device configuration. No production deployment was performed
  by this audit.
