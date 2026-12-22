import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/get-user'
import { createAdminClient } from '@/lib/supabase/server'
import { sendSuggestionOwnerAlert } from '@/lib/email'

const MAX_LENGTH = 5000

export async function POST(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let message: string
  let pageUrl: string | null
  try {
    const body = await request.json()
    message = String(body?.message ?? '').trim()
    pageUrl = typeof body?.pageUrl === 'string' ? body.pageUrl.slice(0, 500) : null
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (!message) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 })
  }
  if (message.length > MAX_LENGTH) {
    return NextResponse.json({ error: `Please keep it under ${MAX_LENGTH} characters` }, { status: 400 })
  }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('name, email')
    .eq('id', user.id)
    .maybeSingle()

  const userEmail = profile?.email ?? user.email ?? null
  const userName = profile?.name ?? user.user_metadata?.full_name ?? null

  const { error } = await admin.from('suggestions').insert({
    user_id: user.id,
    user_email: userEmail,
    user_name: userName,
    message,
    page_url: pageUrl,
  })

  if (error) {
    console.error('[suggestions] insert error:', error.message)
    return NextResponse.json({ error: 'Failed to save suggestion' }, { status: 500 })
  }

  // Best-effort heads-up to the owner; the suggestion is already saved.
  try {
    await sendSuggestionOwnerAlert({ userEmail, userName, message, pageUrl })
  } catch (e) {
    console.error('[suggestions] owner alert failed:', e)
  }

  return NextResponse.json({ ok: true })
}
