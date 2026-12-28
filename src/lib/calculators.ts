/**
 * Financial calculators (US conventions). Illustrative estimates only, not financial advice,
 * loan approval or guaranteed outcomes.
 */

/** Standard amortised monthly payment: P·r / (1 − (1+r)^−n). Handles a 0% rate. */
export function monthlyPI(principal: number, annualRatePct: number, years: number) {
  const n = Math.round(years * 12)
  if (principal <= 0 || n <= 0) return 0
  const r = annualRatePct / 100 / 12
  if (r === 0) return principal / n
  return (principal * r) / (1 - Math.pow(1 + r, -n))
}

export interface MortgageInput {
  price: number
  downPct: number
  ratePct: number
  years: number
  taxRatePct: number // annual property tax as % of price
  insuranceYear: number // annual homeowners insurance (USD)
  hoaMonth: number
  pmiRatePct: number // annual PMI as % of loan, applied only when down payment < 20%
}

export function mortgage(i: MortgageInput) {
  const down = (i.price * i.downPct) / 100
  const loan = Math.max(0, i.price - down)
  const pi = monthlyPI(loan, i.ratePct, i.years)
  const tax = (i.price * i.taxRatePct) / 100 / 12
  const insurance = i.insuranceYear / 12
  const pmi = i.downPct < 20 ? (loan * i.pmiRatePct) / 100 / 12 : 0
  const total = pi + tax + insurance + i.hoaMonth + pmi
  const n = Math.round(i.years * 12)
  const totalInterest = pi * n - loan
  return { down, loan, pi, tax, insurance, hoa: i.hoaMonth, pmi, total, totalInterest: Math.max(0, totalInterest), totalPaid: pi * n + down }
}

/** Remaining balance after k payments. */
export function balanceAfter(principal: number, annualRatePct: number, years: number, k: number) {
  const r = annualRatePct / 100 / 12
  const pmt = monthlyPI(principal, annualRatePct, years)
  if (r === 0) return Math.max(0, principal - pmt * k)
  return Math.max(0, principal * Math.pow(1 + r, k) - (pmt * (Math.pow(1 + r, k) - 1)) / r)
}

export interface AffordabilityInput {
  annualIncome: number
  monthlyDebts: number
  downPayment: number
  ratePct: number
  years: number
  taxRatePct: number
  insuranceYear: number
  hoaMonth: number
  frontEndPct?: number // housing cost / gross monthly income (default 28%)
  backEndPct?: number // total debt / gross monthly income (default 36%)
}

/**
 * Maximum affordable price using the common 28/36 debt-to-income guideline.
 * Solves price such that P&I + tax + insurance + HOA equals the allowed housing budget.
 */
export function affordability(i: AffordabilityInput) {
  const front = (i.frontEndPct ?? 28) / 100
  const back = (i.backEndPct ?? 36) / 100
  const gross = i.annualIncome / 12
  const housingBudget = Math.max(0, Math.min(gross * front, gross * back - i.monthlyDebts))
  const r = i.ratePct / 100 / 12
  const n = Math.round(i.years * 12)
  const factor = r === 0 ? 1 / n : r / (1 - Math.pow(1 + r, -n)) // P&I per $1 of loan
  const fixed = i.insuranceYear / 12 + i.hoaMonth
  const taxPerDollar = i.taxRatePct / 100 / 12
  // budget = factor*(price - down) + taxPerDollar*price + fixed  →  price = (budget - fixed + factor*down) / (factor + taxPerDollar)
  const price = Math.max(0, (housingBudget - fixed + factor * i.downPayment) / (factor + taxPerDollar))
  const maxPrice = housingBudget <= fixed ? 0 : Math.max(0, price)
  const loan = Math.max(0, maxPrice - i.downPayment)
  return {
    grossMonthly: gross,
    housingBudget,
    maxPrice,
    loan,
    frontEndRatio: gross ? housingBudget / gross : 0,
    backEndRatio: gross ? (housingBudget + i.monthlyDebts) / gross : 0,
    limitedBy: gross * front <= gross * back - i.monthlyDebts ? ('front-end (28%)' as const) : ('back-end (36%)' as const),
  }
}

export interface InvestmentInput {
  price: number
  downPct: number
  closingCostsPct: number
  ratePct: number
  years: number
  monthlyRent: number
  vacancyPct: number
  taxYear: number
  insuranceYear: number
  hoaMonth: number
  maintenancePct: number // % of rent
  managementPct: number // % of rent
}

export function investment(i: InvestmentInput) {
  const down = (i.price * i.downPct) / 100
  const closing = (i.price * i.closingCostsPct) / 100
  const loan = i.price - down
  const debtService = monthlyPI(loan, i.ratePct, i.years) * 12
  const grossRent = i.monthlyRent * 12
  const vacancy = (grossRent * i.vacancyPct) / 100
  const effective = grossRent - vacancy
  const opex = i.taxYear + i.insuranceYear + i.hoaMonth * 12 + (grossRent * (i.maintenancePct + i.managementPct)) / 100
  const noi = effective - opex
  const cashFlow = noi - debtService
  const cashInvested = down + closing
  return {
    grossRent, vacancy, effective, opex, noi, debtService, cashFlow, monthlyCashFlow: cashFlow / 12, cashInvested,
    capRate: i.price ? (noi / i.price) * 100 : 0,
    cashOnCash: cashInvested ? (cashFlow / cashInvested) * 100 : 0,
    grm: grossRent ? i.price / grossRent : 0,
    dscr: debtService ? noi / debtService : Infinity,
  }
}
