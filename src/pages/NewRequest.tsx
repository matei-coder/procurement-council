import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, Sparkles, Loader2 } from 'lucide-react'
import { callClaudeJSON } from '../utils/apiClient'

interface FormData {
  request_text: string
  quantity: string
  budget_amount: string
  currency: 'EUR' | 'CHF' | 'USD'
  category_l1: string
  required_by_date: string
  country: string
  business_unit: string
  request_language: string
  preferred_supplier: string
  delivery_countries: string
  data_residency_constraint: boolean
  esg_requirement: boolean
}

const EMPTY: FormData = {
  request_text: '',
  quantity: '',
  budget_amount: '',
  currency: 'EUR',
  category_l1: '',
  required_by_date: '',
  country: '',
  business_unit: '',
  request_language: 'EN',
  preferred_supplier: '',
  delivery_countries: '',
  data_residency_constraint: false,
  esg_requirement: false,
}

const CURRENCY_SYMBOL: Record<string, string> = { EUR: '€', CHF: 'CHF', USD: '$' }

function daysRemaining(dateStr: string): number | null {
  if (!dateStr) return null
  const diff = new Date(dateStr).getTime() - Date.now()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

// ─── Shared field styles ──────────────────────────────────────────────────────
const inputCls =
  'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white'
const labelCls = 'block text-sm font-medium text-gray-700 mb-1'

// ─── Sub-components ───────────────────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return <label className={labelCls}>{children}</label>
}

function Divider() {
  return <div className="border-t border-gray-100 my-6" />
}

// ─── Live Preview ─────────────────────────────────────────────────────────────

function Preview({ form }: { form: FormData }) {
  const days = daysRemaining(form.required_by_date)
  const sym = CURRENCY_SYMBOL[form.currency] ?? form.currency

  return (
    <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 sticky top-6 flex flex-col gap-4">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Request Preview</p>

      {/* Category */}
      {form.category_l1 ? (
        <span className="self-start bg-gray-100 text-gray-600 text-xs font-medium px-2.5 py-1 rounded-full">
          {form.category_l1}
        </span>
      ) : (
        <span className="self-start bg-gray-100 text-gray-400 text-xs px-2.5 py-1 rounded-full italic">
          No category
        </span>
      )}

      {/* Request text preview */}
      {form.request_text && (
        <p className="text-sm text-gray-600 leading-relaxed line-clamp-4">
          {form.request_text}
        </p>
      )}

      <Divider />

      {/* Key fields */}
      <dl className="flex flex-col gap-2.5 text-sm">
        <div className="flex justify-between items-center">
          <dt className="text-gray-400">Budget</dt>
          {form.budget_amount ? (
            <dd className="font-medium text-gray-800">
              {sym} {Number(form.budget_amount).toLocaleString()}
            </dd>
          ) : (
            <dd>
              <span className="bg-orange-100 text-orange-600 text-xs font-medium px-2 py-0.5 rounded-full">
                Not set
              </span>
            </dd>
          )}
        </div>

        <div className="flex justify-between items-center">
          <dt className="text-gray-400">Quantity</dt>
          {form.quantity ? (
            <dd className="font-medium text-gray-800">{Number(form.quantity).toLocaleString()}</dd>
          ) : (
            <dd>
              <span className="bg-red-100 text-red-500 text-xs font-medium px-2 py-0.5 rounded-full">
                Not set
              </span>
            </dd>
          )}
        </div>

        <div className="flex justify-between items-center">
          <dt className="text-gray-400">Deadline</dt>
          <dd className="text-right">
            {form.required_by_date ? (
              <span className="font-medium text-gray-800">{formatDate(form.required_by_date)}</span>
            ) : (
              <span className="text-gray-400">—</span>
            )}
          </dd>
        </div>

        {days !== null && (
          <div className="flex justify-end">
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                days < 0
                  ? 'bg-red-100 text-red-600'
                  : days <= 7
                    ? 'bg-orange-100 text-orange-600'
                    : 'bg-green-100 text-green-700'
              }`}
            >
              {days < 0 ? `${Math.abs(days)}d overdue` : `${days}d remaining`}
            </span>
          </div>
        )}

        {form.country && (
          <div className="flex justify-between items-center">
            <dt className="text-gray-400">Country</dt>
            <dd className="font-medium text-gray-800">{form.country}</dd>
          </div>
        )}

        {form.business_unit && (
          <div className="flex justify-between items-center">
            <dt className="text-gray-400">Business Unit</dt>
            <dd className="font-medium text-gray-800">{form.business_unit}</dd>
          </div>
        )}
      </dl>

      {/* Flag badges */}
      {(form.esg_requirement || form.data_residency_constraint) && (
        <>
          <Divider />
          <div className="flex flex-wrap gap-2">
            {form.esg_requirement && (
              <span className="bg-green-100 text-green-700 text-xs font-medium px-2.5 py-1 rounded-full">
                🌱 ESG Required
              </span>
            )}
            {form.data_residency_constraint && (
              <span className="bg-blue-100 text-blue-700 text-xs font-medium px-2.5 py-1 rounded-full">
                🔒 Data Residency
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function NewRequest() {
  const navigate = useNavigate()
  const [form, setForm] = useState<FormData>(EMPTY)
  const [touched, setTouched] = useState(false)
  const [extracting, setExtracting] = useState(false)

  function set<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleAutoFill() {
    if (!form.request_text.trim()) return
    setExtracting(true)
    try {
      const today = new Date().toISOString().split('T')[0]
      const parsed = await callClaudeJSON<Partial<Omit<FormData, 'request_text'>>>(
        `You are a procurement request parser. Extract structured fields from free-text purchase requests.
Today's date is ${today}. Return ONLY a JSON object — no explanation, no markdown fences.
All fields are optional; omit fields you cannot confidently extract.
For required_by_date convert natural language like "end of March" or "in 3 weeks" to an ISO date (YYYY-MM-DD).
For delivery_countries return a comma-separated string of 2-letter ISO country codes.
For currency return EUR, CHF, or USD only.
For category_l1 return one of: IT, Facilities, Professional Services, Marketing — or omit.
For request_language return EN, FR, DE, ES, PT, or JA based on the language of the text.`,
        `Extract fields from this request:\n\n${form.request_text}`,
        600,
      )
      // Merge extracted fields over current form, keeping request_text intact
      setForm((f) => ({
        ...f,
        ...(parsed.quantity !== undefined && { quantity: String(parsed.quantity) }),
        ...(parsed.budget_amount !== undefined && { budget_amount: String(parsed.budget_amount) }),
        ...(parsed.currency && { currency: parsed.currency }),
        ...(parsed.category_l1 && { category_l1: parsed.category_l1 }),
        ...(parsed.required_by_date && { required_by_date: parsed.required_by_date }),
        ...(parsed.country && { country: parsed.country }),
        ...(parsed.business_unit && { business_unit: parsed.business_unit }),
        ...(parsed.request_language && { request_language: parsed.request_language }),
        ...(parsed.preferred_supplier && { preferred_supplier: parsed.preferred_supplier }),
        ...(parsed.delivery_countries && { delivery_countries: parsed.delivery_countries }),
        ...(parsed.data_residency_constraint !== undefined && {
          data_residency_constraint: Boolean(parsed.data_residency_constraint),
        }),
        ...(parsed.esg_requirement !== undefined && {
          esg_requirement: Boolean(parsed.esg_requirement),
        }),
      }))
    } finally {
      setExtracting(false)
    }
  }

  function handleSubmit() {
    setTouched(true)
    if (!form.request_text.trim()) return
    const id = `REQ-${Date.now()}`
    const existing = JSON.parse(localStorage.getItem('procureai_requests') ?? '[]')
    existing.unshift({ id, saved_at: new Date().toISOString(), form })
    localStorage.setItem('procureai_requests', JSON.stringify(existing))
    navigate('/requests', { state: { requestId: id } })
  }

  function handleSaveDraft() {
    const existing = JSON.parse(localStorage.getItem('procureai_drafts') ?? '[]')
    existing.push({ ...form, saved_at: new Date().toISOString() })
    localStorage.setItem('procureai_drafts', JSON.stringify(existing))
  }

  const textInvalid = touched && !form.request_text.trim()

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-8">
      <div className="flex gap-8">

        {/* ── Left: Form ── */}
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-gray-900 mb-6">New Procurement Request</h2>

          {/* Row 1 — Request Text */}
          <div>
            <div className="flex items-center gap-2 mb-1">
              <label className={labelCls.replace('mb-1', '')}>Purchase Request</label>
              <span className="text-[10px] font-medium bg-indigo-50 text-indigo-500 px-2 py-0.5 rounded-full">
                Free text — write naturally
              </span>
            </div>
            <textarea
              rows={5}
              value={form.request_text}
              onChange={(e) => set('request_text', e.target.value)}
              placeholder="e.g. I need 500 laptops delivered to our Berlin office by end of March, budget around 400k EUR, prefer Dell if possible"
              className={`${inputCls} resize-none ${textInvalid ? 'border-red-400 ring-1 ring-red-400' : ''}`}
            />
            {textInvalid && (
              <p className="text-xs text-red-500 mt-1">Request text is required.</p>
            )}
            <div className="flex justify-end mt-2">
              <button
                onClick={handleAutoFill}
                disabled={extracting || !form.request_text.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                {extracting
                  ? <><Loader2 size={13} className="animate-spin" /> Extracting…</>
                  : <><Sparkles size={13} /> Auto-fill from text</>}
              </button>
            </div>
          </div>

          <Divider />

          {/* Row 2 — Quantity + Budget */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Quantity <span className="text-gray-400 font-normal">(optional)</span></Label>
              <input
                type="number"
                value={form.quantity}
                onChange={(e) => set('quantity', e.target.value)}
                placeholder="e.g. 500"
                className={inputCls}
              />
            </div>
            <div>
              <Label>Budget Amount <span className="text-gray-400 font-normal">(optional)</span></Label>
              <input
                type="number"
                value={form.budget_amount}
                onChange={(e) => set('budget_amount', e.target.value)}
                placeholder="e.g. 400000"
                className={inputCls}
              />
            </div>
          </div>

          <Divider />

          {/* Row 3 — Currency + Category + Date */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Currency</Label>
              <select
                value={form.currency}
                onChange={(e) => set('currency', e.target.value as FormData['currency'])}
                className={inputCls}
              >
                <option value="EUR">EUR — €</option>
                <option value="CHF">CHF</option>
                <option value="USD">USD — $</option>
              </select>
            </div>
            <div>
              <Label>Category L1</Label>
              <select
                value={form.category_l1}
                onChange={(e) => set('category_l1', e.target.value)}
                className={inputCls}
              >
                <option value="">— Select —</option>
                <option value="IT">IT</option>
                <option value="Facilities">Facilities</option>
                <option value="Professional Services">Professional Services</option>
                <option value="Marketing">Marketing</option>
              </select>
            </div>
            <div>
              <Label>Required By Date</Label>
              <input
                type="date"
                value={form.required_by_date}
                onChange={(e) => set('required_by_date', e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <Divider />

          {/* Row 4 — Country + Business Unit */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Country</Label>
              <input
                type="text"
                value={form.country}
                onChange={(e) => set('country', e.target.value)}
                placeholder="e.g. DE"
                className={inputCls}
              />
            </div>
            <div>
              <Label>Business Unit</Label>
              <input
                type="text"
                value={form.business_unit}
                onChange={(e) => set('business_unit', e.target.value)}
                placeholder="e.g. Finance"
                className={inputCls}
              />
            </div>
          </div>

          <Divider />

          {/* Row 5 — Language + Preferred Supplier */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Request Language</Label>
              <select
                value={form.request_language}
                onChange={(e) => set('request_language', e.target.value)}
                className={inputCls}
              >
                <option value="EN">EN — English</option>
                <option value="FR">FR — French</option>
                <option value="DE">DE — German</option>
                <option value="ES">ES — Spanish</option>
                <option value="PT">PT — Portuguese</option>
                <option value="JA">JA — Japanese</option>
              </select>
            </div>
            <div>
              <Label>Preferred Supplier <span className="text-gray-400 font-normal">(optional)</span></Label>
              <input
                type="text"
                value={form.preferred_supplier}
                onChange={(e) => set('preferred_supplier', e.target.value)}
                placeholder="e.g. Dell, Siemens"
                className={inputCls}
              />
            </div>
          </div>

          <Divider />

          {/* Row 6 — Delivery Countries */}
          <div>
            <Label>Delivery Countries</Label>
            <input
              type="text"
              value={form.delivery_countries}
              onChange={(e) => set('delivery_countries', e.target.value)}
              placeholder="DE, FR, NL (comma separated)"
              className={inputCls}
            />
          </div>

          <Divider />

          {/* Row 7 — Checkboxes */}
          <div className="flex items-center gap-8">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.data_residency_constraint}
                onChange={(e) => set('data_residency_constraint', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-gray-700">Data Residency Constraint</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.esg_requirement}
                onChange={(e) => set('esg_requirement', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-gray-700">ESG Requirement</span>
            </label>
          </div>

          <Divider />

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => { setForm(EMPTY); setTouched(false) }}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Clear
            </button>
            <button
              onClick={handleSaveDraft}
              className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Save Draft
            </button>
            <button
              onClick={handleSubmit}
              className="flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              <Users size={15} />
              Send to Agent Council
            </button>
          </div>
        </div>

        {/* ── Right: Live Preview ── */}
        <div className="w-72 shrink-0">
          <Preview form={form} />
        </div>

      </div>
    </div>
  )
}
