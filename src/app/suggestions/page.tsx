import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { Navbar } from '@/components/layout/Navbar'
import { SuggestionsList, type Suggestion } from '@/components/admin/SuggestionsList'
import { OWNER_EMAIL } from '@/lib/constants'

export default async function SuggestionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login?redirectTo=/suggestions')
  if (user.email !== OWNER_EMAIL) redirect('/dashboard')

  const { data } = await createAdminClient()
    .from('suggestions')
    .select('id, user_email, user_name, message, page_url, status, created_at')
    .order('created_at', { ascending: false })

  return (
    <div className="flex flex-col min-h-full">
      <Navbar user={user} />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Suggestions</h1>
          <p className="text-sm text-muted-foreground">
            Issues and feature ideas submitted by users. Only you can see this page.
          </p>
        </div>
        <SuggestionsList initial={(data ?? []) as Suggestion[]} />
      </main>
    </div>
  )
}
