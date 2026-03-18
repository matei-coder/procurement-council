import type {
  AllData,
  PurchaseRequest,
  Supplier,
  SupplierWithPricing,
  PricingRow,
  Category,
  HistoricalAward,
} from '../types'
import { countryToRegion, getPricingTier, calculateTotalCost } from './pricingCalculator'

// Module-level cache
let cachedData: AllData | null = null

// ─── CSV Parser ───────────────────────────────────────────────────────────────

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      // Handle escaped quotes ("")
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split('\n').filter((l) => l.trim())
  if (lines.length < 2) return []

  const headers = parseCSVLine(lines[0]).map((h) => h.replace(/^"|"$/g, '').trim())

  return lines.slice(1).map((line) => {
    const values = parseCSVLine(line)
    return Object.fromEntries(
      headers.map((h, i) => [h, (values[i] ?? '').replace(/^"|"$/g, '').trim()]),
    )
  })
}

// Parse pipe-delimited list stored in a CSV cell
function parseList(value: string): string[] {
  if (!value) return []
  return value.split('|').map((s) => s.trim()).filter(Boolean)
}

function parseBool(value: string): boolean {
  return value?.toLowerCase() === 'true' || value === '1'
}

function parseNum(value: string): number {
  return parseFloat(value) || 0
}

// ─── Entity Parsers ───────────────────────────────────────────────────────────

function parseSuppliers(rows: Record<string, string>[]): Supplier[] {
  return rows.map((r) => ({
    supplier_id: r.supplier_id ?? r.id ?? '',
    supplier_name: r.supplier_name ?? r.name ?? '',
    category_l1: r.category_l1 ?? '',
    category_l2: r.category_l2 ?? '',
    country_hq: r.country_hq ?? r.country ?? '',
    service_regions: parseList(r.service_regions),
    currency: r.currency ?? 'EUR',
    pricing_model: r.pricing_model ?? '',
    quality_score: parseNum(r.quality_score),
    risk_score: parseNum(r.risk_score),
    esg_score: parseNum(r.esg_score),
    preferred_supplier: parseBool(r.preferred_supplier),
    is_restricted: parseBool(r.is_restricted),
    restriction_reason: r.restriction_reason ?? '',
    capacity_per_month: parseNum(r.capacity_per_month),
  }))
}

function parsePricing(rows: Record<string, string>[]): PricingRow[] {
  return rows.map((r) => ({
    pricing_id: r.pricing_id ?? r.id ?? '',
    supplier_id: r.supplier_id ?? '',
    category_l1: r.category_l1 ?? '',
    category_l2: r.category_l2 ?? '',
    region: (r.region ?? 'EU') as PricingRow['region'],
    currency: r.currency ?? 'EUR',
    pricing_model: r.pricing_model ?? '',
    min_quantity: parseNum(r.min_quantity),
    max_quantity: parseNum(r.max_quantity),
    unit_price: parseNum(r.unit_price),
    moq: parseNum(r.moq),
    standard_lead_time_days: parseNum(r.standard_lead_time_days),
    expedited_lead_time_days: parseNum(r.expedited_lead_time_days),
    expedited_unit_price: parseNum(r.expedited_unit_price),
    valid_from: r.valid_from ?? '',
    valid_to: r.valid_to ?? '',
  }))
}

function parseCategories(rows: Record<string, string>[]): Category[] {
  return rows.map((r) => ({
    category_l1: r.category_l1 ?? '',
    category_l2: r.category_l2 ?? '',
    category_description: r.category_description ?? '',
    typical_unit: r.typical_unit ?? '',
    pricing_model: r.pricing_model ?? '',
  }))
}

function parseHistoricalAwards(rows: Record<string, string>[]): HistoricalAward[] {
  return rows.map((r) => ({
    award_id: r.award_id ?? r.id ?? '',
    request_id: r.request_id ?? '',
    award_date: r.award_date ?? '',
    supplier_id: r.supplier_id ?? '',
    supplier_name: r.supplier_name ?? '',
    total_value: parseNum(r.total_value),
    awarded: parseBool(r.awarded),
    award_rank: parseNum(r.award_rank),
    decision_rationale: r.decision_rationale ?? '',
    policy_compliant: parseBool(r.policy_compliant),
    preferred_supplier_used: parseBool(r.preferred_supplier_used),
    escalation_required: parseBool(r.escalation_required),
    escalated_to: r.escalated_to ?? '',
    savings_pct: parseNum(r.savings_pct),
    lead_time_days: parseNum(r.lead_time_days),
  }))
}

function parseRequests(raw: any[]): PurchaseRequest[] {
  return raw.map((r) => ({
    ...r,
    quantity: r.quantity != null ? Number(r.quantity) : null,
    budget_amount: r.budget_amount != null ? Number(r.budget_amount) : null,
    delivery_countries: Array.isArray(r.delivery_countries)
      ? r.delivery_countries
      : parseList(String(r.delivery_countries ?? '')),
    scenario_tags: Array.isArray(r.scenario_tags)
      ? r.scenario_tags
      : parseList(String(r.scenario_tags ?? '')),
    data_residency_constraint: Boolean(r.data_residency_constraint),
    esg_requirement: Boolean(r.esg_requirement),
    preferred_supplier_mentioned: r.preferred_supplier_mentioned || null,
    incumbent_supplier: r.incumbent_supplier || null,
  }))
}

// ─── Fetcher ──────────────────────────────────────────────────────────────────

async function fetchText(path: string): Promise<string> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`)
  return res.text()
}

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(path)
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`)
  return res.json()
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function loadAllData(): Promise<AllData> {
  if (cachedData) return cachedData

  const [requestsRaw, suppliersCSV, pricingCSV, categoriesCSV, policiesRaw, awardsCSV] =
    await Promise.all([
      fetchJSON<any[]>('/data/requests.json').catch(() => []),
      fetchText('/data/suppliers.csv').catch(() => ''),
      fetchText('/data/pricing.csv').catch(() => ''),
      fetchText('/data/categories.csv').catch(() => ''),
      fetchJSON<any>('/data/policies.json').catch(() => ({})),
      fetchText('/data/historical_awards.csv').catch(() => ''),
    ])

  cachedData = {
    requests: parseRequests(requestsRaw),
    suppliers: suppliersCSV ? parseSuppliers(parseCSV(suppliersCSV)) : [],
    pricing: pricingCSV ? parsePricing(parseCSV(pricingCSV)) : [],
    categories: categoriesCSV ? parseCategories(parseCSV(categoriesCSV)) : [],
    policies: policiesRaw,
    historicalAwards: awardsCSV ? parseHistoricalAwards(parseCSV(awardsCSV)) : [],
  }

  return cachedData
}

export function getSuppliersForRequest(
  request: PurchaseRequest,
  suppliers: Supplier[],
  pricing: PricingRow[],
): SupplierWithPricing[] {
  // Derive delivery regions from delivery countries
  const deliveryRegions = [
    ...new Set(request.delivery_countries.map((c) => countryToRegion(c))),
  ]
  const primaryRegion = deliveryRegions[0] ?? countryToRegion(request.country)

  // Effective quantity: use request quantity or fallback to first tier min
  const effectiveQuantity = (supplierId: string): number => {
    if (request.quantity != null) return request.quantity
    const firstTier = pricing.find(
      (p) =>
        p.supplier_id === supplierId &&
        p.category_l1 === request.category_l1 &&
        p.category_l2 === request.category_l2,
    )
    return firstTier?.min_quantity ?? 1
  }

  // Filter by category match AND service region overlap
  const matching = suppliers.filter(
    (s) =>
      s.category_l1 === request.category_l1 &&
      s.category_l2 === request.category_l2 &&
      s.service_regions.some((r) => deliveryRegions.includes(r)),
  )

  return matching.map((s) => {
    const qty = effectiveQuantity(s.supplier_id)

    // Try primary region first, then any delivery region
    let pricingRow =
      getPricingTier(s.supplier_id, s.category_l1, s.category_l2, primaryRegion, qty, pricing) ??
      deliveryRegions
        .slice(1)
        .reduce<PricingRow | null>(
          (found, region) =>
            found ??
            getPricingTier(s.supplier_id, s.category_l1, s.category_l2, region, qty, pricing),
          null,
        )

    const total_cost =
      pricingRow != null ? calculateTotalCost(pricingRow, qty, false) : null

    return {
      ...s,
      pricing: pricingRow,
      total_cost,
      region: primaryRegion,
    } as SupplierWithPricing
  })
}
