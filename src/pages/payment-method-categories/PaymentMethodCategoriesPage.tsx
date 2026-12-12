import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import AdminModal from '../../components/AdminModal'
import AdminPageHeader from '../../components/AdminPageHeader'
import { apiFetch } from '../../lib/api'
import type { ApiPaymentMethodCategory, LaravelPaginator } from '../../types/apiAdmin'

type FormState = {
  name: string
  is_cash: boolean
  is_mobile_money: boolean
  deducts_customer_balance: boolean
  is_available: boolean
}

const EMPTY_FORM: FormState = {
  name: '',
  is_cash: false,
  is_mobile_money: false,
  deducts_customer_balance: false,
  is_available: true,
}

/** Options de la catégorie : elles pilotent la clôture de caisse et les rapports de toutes les organisations. */
const FLAGS: { key: Exclude<keyof FormState, 'name'>; label: string; help: string }[] = [
  { key: 'is_cash', label: 'Espèces', help: 'Compté dans le solde espèces du tiroir (clôture de caisse, rapports).' },
  { key: 'is_mobile_money', label: 'Mobile money', help: 'Compté dans le total mobile money (MTN, Moov, Celtis…).' },
  { key: 'deducts_customer_balance', label: 'Débite le compte client', help: 'Le paiement est retiré du solde du client.' },
  { key: 'is_available', label: 'Disponible', help: 'Proposée aux organisations pour leurs moyens de paiement.' },
]

function YesNo({ value }: { value: boolean }) {
  return value ? (
    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">Oui</span>
  ) : (
    <span className="text-xs text-gray-400">Non</span>
  )
}

export default function PaymentMethodCategoriesPage() {
  const [items, setItems] = useState<ApiPaymentMethodCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch<LaravelPaginator<ApiPaymentMethodCategory>>('/Admin/payment-method-categories')
      setItems(res.data ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chargement impossible.')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = requestAnimationFrame(() => {
      void load()
    })
    return () => cancelAnimationFrame(t)
  }, [load])

  function openCreate() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(item: ApiPaymentMethodCategory) {
    setEditingId(item.id)
    setForm({
      name: item.name,
      is_cash: Boolean(item.is_cash),
      is_mobile_money: Boolean(item.is_mobile_money),
      deducts_customer_balance: Boolean(item.deducts_customer_balance),
      is_available: Boolean(item.is_available),
    })
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError('Le nom est obligatoire.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = { ...form, name: form.name.trim() }
      if (editingId == null) {
        await apiFetch('/Admin/payment-method-categories', { method: 'POST', json: body })
      } else {
        await apiFetch(`/Admin/payment-method-categories/${editingId}`, { method: 'PATCH', json: body })
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Enregistrement impossible.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: ApiPaymentMethodCategory) {
    if (!window.confirm(`Supprimer la catégorie « ${item.name} » ?`)) return
    setDeletingId(item.id)
    setError(null)
    try {
      await apiFetch(`/Admin/payment-method-categories/${item.id}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((c) => c.id !== item.id))
    } catch (err) {
      // 409 : catégorie encore utilisée par des moyens de paiement (message de l'API).
      setError(err instanceof Error ? err.message : 'Suppression impossible.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Catégories de paiement"
        description="Catégories communes à toutes les organisations : chacune y rattache ses moyens de paiement."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-600"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Nouvelle catégorie
          </button>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="px-6 py-12 text-center text-gray-500">Chargement…</div>
          ) : (
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-gray-600">
                  <th className="px-6 py-3 font-semibold">Nom</th>
                  {FLAGS.map((f) => (
                    <th key={f.key} className="px-6 py-3 text-center font-semibold">{f.label}</th>
                  ))}
                  <th className="px-6 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={FLAGS.length + 2} className="px-6 py-10 text-center text-gray-500">
                      Aucune catégorie.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-6 py-4 font-medium text-gray-900">{item.name}</td>
                      {FLAGS.map((f) => (
                        <td key={f.key} className="px-6 py-4 text-center">
                          <YesNo value={Boolean(item[f.key])} />
                        </td>
                      ))}
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Modifier"
                            aria-label={`Modifier : ${item.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-[#3B82F6] hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            disabled={deletingId === item.id}
                            title="Supprimer"
                            aria-label={`Supprimer : ${item.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <AdminModal
        open={modalOpen}
        title={editingId == null ? 'Nouvelle catégorie' : 'Modifier la catégorie'}
        onClose={() => setModalOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="payment-method-category-form"
              disabled={saving}
              className="rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-medium text-white hover:bg-blue-600 disabled:opacity-50"
            >
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        }
      >
        <form id="payment-method-category-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {formError}
            </div>
          )}
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Nom</span>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              maxLength={255}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#3B82F6] focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
              autoFocus
            />
          </label>
          {FLAGS.map((f) => (
            <label key={f.key} className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={form[f.key]}
                onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.checked }))}
                className="mt-1 h-4 w-4 rounded border-gray-300"
              />
              <span>
                <span className="block text-sm font-medium text-gray-800">{f.label}</span>
                <span className="block text-xs text-gray-500">{f.help}</span>
              </span>
            </label>
          ))}
          {editingId != null && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Une modification s’applique à toutes les organisations qui utilisent cette catégorie.
            </p>
          )}
        </form>
      </AdminModal>
    </div>
  )
}
