import { NextRequest, NextResponse, after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { sendTeeTimePostedEmails, sendTeeTimeCreatedOwnerAlert } from '@/lib/email'
import { getUserFromRequest } from '@/lib/get-user'
import { OWNER_EMAIL } from '@/lib/constants'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const groupId = searchParams.get('groupId')

  if (!groupId) {
    return NextResponse.json({ error: 'groupId is required' }, { status: 400 })
  }

  const user = await getUserFromRequest(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const adminSupabase = createAdminClient()

  // Verify user is a member of this group
  const { data: member } = await adminSupabase
    .from('group_members')
    .select('id, is_admin')
    .eq('group_id', groupId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Fetch group info
  const { data: group } = await adminSupabase
    .from('groups')
    .select('name, home_course')
    .eq('id', groupId)
    .single()

  const today = new Date().toISOString().split('T')[0]

  const { data: upcomingRaw, error: upcomingError } = await adminSupabase
    .from('tee_times')
    .select(`
      id, date, start_time, course, max_slots, notes, deleted_at, created_at, group_id,
      rsvps (
        id, status, note,
        member:group_members ( id, invited_name, profiles ( name ) )
      )
    `)
    .eq('group_id', groupId)
    .is('deleted_at', null)
    .gte('date', today)
    .order('date', { ascending: true })
    .order('start_time', { ascending: true })

  if (upcomingError) {
    return NextResponse.json({ error: upcomingError.message }, { status: 500 })
  }

  const { data: pastRaw, error: pastError } = await adminSupabase
    .from('tee_times')
    .select(`
      id, date, start_time, course, max_slots, notes, deleted_at, created_at, group_id,
      rsvps (
        id, status, note,
        member:group_members ( id, invited_name, profiles ( name ) )
      )
    `)
    .eq('group_id', groupId)
    .lt('date', today)
    .order('date', { ascending: false })
    .limit(20)

  if (pastError) {
    return NextResponse.json({ error: pastError.message }, { status: 500 })
  }

  // Fetch pending proposals for all these tee times
  const allTeeTimeIds = [...(upcomingRaw ?? []), ...(pastRaw ?? [])].map(tt => tt.id)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = adminSupabase as any
  const { data: pendingProposals } = allTeeTimeIds.length > 0
    ? await db
        .from('tee_time_proposals')
        .select('id, tee_time_id, proposed_date, proposed_start_time, proposed_course, proposal_responses(member_id, response)')
        .in('tee_time_id', allTeeTimeIds)
        .eq('status', 'pending')
    : { data: [] }

  const proposalByTeeTime = Object.fromEntries(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ((pendingProposals ?? []) as any[]).map((p: any) => [p.tee_time_id, p])
  )

  const annotate = (tt: { id: string }) => ({
    ...tt,
    pendingProposal: proposalByTeeTime[tt.id] ?? null,
  })

  return NextResponse.json({
    upcoming: (upcomingRaw ?? []).map(annotate),
    past: (pastRaw ?? []).map(annotate),
    group,
  })
}

export async function POST(request: NextRequest) {
  try {
  const user = await getUserFromRequest(request)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: { groupId: string; date: string; time: string; course: string; maxSlots: number; inviteeIds?: string[]; notes?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { groupId, date, time, course, maxSlots, inviteeIds, notes } = body

  if (!groupId || !date || !time || !course) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const adminSupabase = createAdminClient()

  // Verify user is an admin of this group
  const { data: adminMember } = await adminSupabase
    .from('group_members')
    .select('id, is_admin')
    .eq('group_id', groupId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!adminMember?.is_admin) {
    return NextResponse.json({ error: 'Only group admins can create tee times.' }, { status: 403 })
  }

  // Create the tee time
  const { data: teeTime, error: ttError } = await adminSupabase
    .from('tee_times')
    .insert({
      group_id: groupId,
      date,
      start_time: time,
      course: course.trim(),
      max_slots: maxSlots ?? 4,
      notes: notes?.trim() || null,
      created_by: user.id,
    })
    .select()
    .single()

  if (ttError || !teeTime) {
    return NextResponse.json({ error: ttError?.message ?? 'Failed to create tee time' }, { status: 500 })
  }

  // Fetch invitees: use explicit list if provided, otherwise all members
  const membersQuery = adminSupabase
    .from('group_members')
    .select('id, invited_email, invited_name, profiles(name, email)')
    .eq('group_id', groupId)

  const { data: fetchedInvitees } = inviteeIds && inviteeIds.length > 0
    ? await membersQuery.in('id', inviteeIds)
    : await membersQuery

  // Always include the admin who created the tee time
  const inviteeMap = new Map((fetchedInvitees ?? []).map((m) => [m.id, m]))
  if (!inviteeMap.has(adminMember.id)) {
    const { data: adminMemberFull } = await adminSupabase
      .from('group_members')
      .select('id, invited_email, invited_name, profiles(name, email)')
      .eq('id', adminMember.id)
      .single()
    if (adminMemberFull) inviteeMap.set(adminMember.id, adminMemberFull)
  }
  const invitees = Array.from(inviteeMap.values())

  const [{ data: groupData }, { data: adminProfile }] = await Promise.all([
    adminSupabase.from('groups').select('name').eq('id', groupId).single(),
    adminSupabase.from('profiles').select('name').eq('id', user.id).maybeSingle(),
  ])

  let recipients: { name: string; email: string }[] = []

  if (invitees.length > 0) {
    await Promise.all([
      adminSupabase.from('invites').insert(
        invitees.map((m) => ({
          tee_time_id: teeTime.id,
          member_id: m.id,
        }))
      ),
      adminSupabase.from('rsvps').insert(
        invitees.map((m) => ({
          tee_time_id: teeTime.id,
          member_id: m.id,
          status: m.id === adminMember.id ? ('in' as const) : ('pending' as const),
        }))
      ),
    ])

    recipients = invitees
      .filter((m) => m.id !== adminMember.id)
      .map((m) => {
        const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles
        const email = profile?.email ?? m.invited_email
        const name = profile?.name ?? m.invited_name ?? 'Player'
        return email ? { name, email } : null
      })
      .filter(Boolean) as { name: string; email: string }[]
  }

  // Email delivery isn't on the critical path of the request — send it after
  // the response goes out so creating a tee time with many invitees doesn't
  // block on Resend round-trips.
  after(async () => {
    if (recipients.length > 0) {
      await sendTeeTimePostedEmails(recipients, {
        teeTimeId: teeTime.id,
        date: teeTime.date,
        startTime: teeTime.start_time,
        course: teeTime.course,
        groupName: groupData?.name ?? 'Your Golf Group',
        notes: teeTime.notes,
        adminName: adminProfile?.name ?? null,
      })
    }

    const { data: ownerProfile } = await adminSupabase
      .from('profiles')
      .select('tee_time_alert_enabled')
      .eq('email', OWNER_EMAIL)
      .maybeSingle()

    if (ownerProfile?.tee_time_alert_enabled !== false) {
      await sendTeeTimeCreatedOwnerAlert({
        teeTimeId: teeTime.id,
        date: teeTime.date,
        startTime: teeTime.start_time,
        course: teeTime.course,
        groupName: groupData?.name ?? 'Unknown Group',
        notes: teeTime.notes ?? null,
        adminName: adminProfile?.name ?? null,
        adminEmail: user.email ?? 'Unknown',
        inviteeCount: invitees.length,
      })
    }
  })

  return NextResponse.json({ teeTime }, { status: 201 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[POST /api/tee-times] Unhandled error:', message)
    return NextResponse.json({ error: `Internal error: ${message}` }, { status: 500 })
  }
}
