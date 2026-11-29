'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { authFetch } from '@/lib/auth-fetch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface ProfileFormProps {
  name: string
  email: string
  phone: string | null
  isOwner?: boolean
  teeTimeAlertEnabled?: boolean
}

export function ProfileForm({
  name: initialName,
  email,
  phone: initialPhone,
  isOwner = false,
  teeTimeAlertEnabled = true,
}: ProfileFormProps) {
  const [name, setName] = useState(initialName)
  const [phone, setPhone] = useState(initialPhone ?? '')
  const [saving, setSaving] = useState(false)
  const [alertEnabled, setAlertEnabled] = useState(teeTimeAlertEnabled)
  const [alertSaving, setAlertSaving] = useState(false)

  async function handleToggleAlert() {
    const next = !alertEnabled
    setAlertEnabled(next)
    setAlertSaving(true)
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tee_time_alert_enabled: next }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAlertEnabled(!next)
        toast.error(data.error ?? 'Failed to save')
      } else {
        toast.success(next ? 'Tee time alert emails turned on' : 'Tee time alert emails turned off')
      }
    } catch {
      setAlertEnabled(!next)
      toast.error('Network error — please try again.')
    } finally {
      setAlertSaving(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Failed to save')
      } else {
        toast.success('Profile saved')
      }
    } catch {
      toast.error('Network error — please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8 max-w-sm">
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="profile-name">Name</Label>
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={saving}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-email">Email</Label>
        <Input
          id="profile-email"
          value={email}
          disabled
          className="text-muted-foreground"
        />
        <p className="text-xs text-muted-foreground">Email cannot be changed here.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-phone">Phone</Label>
        <Input
          id="profile-phone"
          type="tel"
          placeholder="e.g. 555-867-5309"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          disabled={saving}
        />
      </div>

      <Button type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save Changes'}
      </Button>
    </form>

    {isOwner && (
      <div className="space-y-1.5">
        <Label>Notifications</Label>
        <div className="flex items-center justify-between rounded-lg border px-4 py-3">
          <div className="pr-4">
            <p className="text-sm font-medium">New tee time alert emails</p>
            <p className="text-xs text-muted-foreground">
              Get a system email every time a tee time is created.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={alertEnabled}
            aria-label="Toggle new tee time alert emails"
            disabled={alertSaving}
            onClick={handleToggleAlert}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
              alertEnabled ? 'bg-primary' : 'bg-input'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-background shadow transition-transform ${
                alertEnabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>
    )}
    </div>
  )
}
