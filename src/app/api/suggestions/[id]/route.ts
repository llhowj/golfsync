import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/get-user'
import { createAdminClient } from '@/lib/supabase/server'
import { OWNER_EMAIL } from '@/lib/constants'

const STATUSES = ['new', 'planned', 'done', 'declined'] as const

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.email !== OWNER_EMAIL) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  let status: string
  try {
    const body = await request.json()
    status = String(body?.status ?? '')
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  const { error } = await createAdminClient()
    .from('suggestions')
    .update({ status })
    .eq('id', id)

  if (error) {
    console.error('[suggestions] update error:', error.message)
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
