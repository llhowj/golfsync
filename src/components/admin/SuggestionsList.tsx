'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { authFetch } from '@/lib/auth-fetch'
import { Card, CardContent } from '@/components/ui/card'

export type SuggestionStatus = 'new' | 'planned' | 'done' | 'declined'

export interface Suggestion {
  id: string
  user_email: string | null
  user_name: string | null
  message: string
  page_url: string | null
  status: SuggestionStatus
  created_at: string
}

const STATUS_LABELS: Record<SuggestionStatus, string> = {
  new: 'New',
  planned: 'Planned',
  done: 'Done',
  declined: 'Declined',
}

const FILTERS: (SuggestionStatus | 'all')[] = ['all', 'new', 'planned', 'done', 'declined']

export function SuggestionsList({ initial }: { initial: Suggestion[] }) {
  const [items, setItems] = useState(initial)
  const [filter, setFilter] = useState<SuggestionStatus | 'all'>('all')

  async function updateStatus(id: string, status: SuggestionStatus) {
    const prev = items
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, status } : x)))
    const res = await authFetch(`/api/suggestions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => null)
    if (!res?.ok) {
      setItems(prev)
      toast.error('Failed to update status.')
    }
  }

  const visible = filter === 'all' ? items : items.filter((x) => x.status === filter)
  const count = (s: SuggestionStatus | 'all') =>
    s === 'all' ? items.length : items.filter((x) => x.status === s).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 h-8 rounded-full text-sm border transition-colors ${
              filter === f
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background hover:bg-muted border-border'
            }`}
          >
            {f === 'all' ? 'All' : STATUS_LABELS[f]} ({count(f)})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">No suggestions here yet.</p>
      ) : (
        visible.map((s) => (
          <Card key={s.id}>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {s.user_name ?? s.user_email ?? 'Unknown user'}
                    {s.user_name && s.user_email && (
                      <span className="text-muted-foreground font-normal"> · {s.user_email}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(s.created_at).toLocaleString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
                    })}
                    {s.page_url && <> · from {s.page_url}</>}
                  </p>
                </div>
                <select
                  value={s.status}
                  onChange={(e) => updateStatus(s.id, e.target.value as SuggestionStatus)}
                  className="h-8 rounded-md border border-border bg-background px-2 text-sm shrink-0"
                  aria-label="Status"
                >
                  {(Object.keys(STATUS_LABELS) as SuggestionStatus[]).map((st) => (
                    <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                  ))}
                </select>
              </div>
              <p className="text-sm whitespace-pre-wrap break-words">{s.message}</p>
              {s.user_email && (
                <a
                  href={`mailto:${s.user_email}?subject=${encodeURIComponent('Re: your GolfSync suggestion')}`}
                  className="text-xs text-primary hover:underline"
                >
                  Reply by email
                </a>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
