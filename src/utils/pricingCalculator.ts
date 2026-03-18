import type { PricingRow } from '../types'

export const COUNTRY_REGION_MAP: Record<string, string> = {
  DE: 'EU', FR: 'EU', NL: 'EU', BE: 'EU', AT: 'EU',
  IT: 'EU', ES: 'EU', PL: 'EU', UK: 'EU', CH: 'EU',
  US: 'Americas', CA: 'Americas', BR: 'Americas', MX: 'Americas',
  SG: 'APAC', AU: 'APAC', IN: 'APAC', JP: 'APAC',
  UAE: 'MEA', ZA: 'MEA',
}

export function countryToRegion(country: string): string {
  return COUNTRY_REGION_MAP[country.toUpperCase()] ?? 'EU'
}

export function getPricingTier(
  supplierId: string,
  category_l1: string,
  category_l2: string,
  region: string,
  quantity: number,
  pricing: PricingRow[],
): PricingRow | null {
  return (
    pricing.find(
      (p) =>
        p.supplier_id === supplierId &&
        p.category_l1 === category_l1 &&
        p.category_l2 === category_l2 &&
        p.region === region &&
        quantity >= p.min_quantity &&
        quantity <= p.max_quantity,
    ) ?? null
  )
}

export function calculateTotalCost(
  pricingRow: PricingRow,
  quantity: number,
  expedited: boolean,
): number {
  const unitPrice = expedited ? pricingRow.expedited_unit_price : pricingRow.unit_price
  return unitPrice * quantity
}

interface ApprovalTier {
  tier: number
  approver: string
  quotesRequired: number
}

const THRESHOLDS: Record<string, number[]> = {
  EUR: [25_000, 100_000, 500_000, 5_000_000],
  CHF: [27_500, 110_000, 550_000, 5_500_000],
  USD: [27_000, 108_000, 540_000, 5_400_000],
}

const APPROVERS = [
  'Business',
  'Business + Procurement',
  'Head of Category',
  'Head of Strategic Sourcing',
  'CPO',
]

const QUOTES_REQUIRED = [1, 2, 3, 3, 3]

export function getApprovalTier(
  totalValue: number,
  currency: string,
  _policies: any,
): ApprovalTier {
  const thresholds = THRESHOLDS[currency] ?? THRESHOLDS['EUR']

  let tier = 0
  for (const threshold of thresholds) {
    if (totalValue >= threshold) tier++
  }

  return {
    tier: tier + 1,
    approver: APPROVERS[tier],
    quotesRequired: QUOTES_REQUIRED[tier],
  }
}
