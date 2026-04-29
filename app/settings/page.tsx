'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'

type Feed = {
  id: string
  name: string
  app_type: string
  ical_url: string
  last_synced_at: string | null
}

const APP_OPTIONS = [
  { value: 'gamechanger', label: 'GameChanger', color: 'bg-green-100 text-green-800', emoji: '⚾' },
  { value: 'crossbar', label: 'Crossbar', color: 'bg-blue-100 text-blue-800', emoji: '🏒' },
  { value: 'other', label: 'Other', color: 'bg-slate-100 text-slate-800', emoji: '📅' },
]

const HELP = {
  gamechanger: 'In the GameChanger app or web: open your team → Schedule → tap the calendar icon or "Subscribe to Calendar" → copy the URL.',
  crossbar: 'In Crossbar: open your team → Schedule → "Export Calendar" or "Sync Calendar" → copy the .ics URL.',
  other: 'Paste any standard iCal (.ics) calendar URL.',
}

function SettingsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isOnboarding = searchParams.get('onboarding') === 'true'

  const [feeds, setFeeds] = useState<Feed[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [name, setName] = useState('')
  const [appType, setAppType] = useState('gamechanger')
  const [icalUrl, setIcalUrl] = useState('')

  const loadFeeds = useCallback(async () => {
    const supabase = createClient()
    const { data, error } = await supabase.from('feeds').select('*').order('created_at')
    if (!error && data) setFeeds(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadFeeds()
  }, [loadFeeds])

  async function addFeed(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { error } = await supabase.from('feeds').insert({
      user_id: user.id,
      name,
      app_type: appType,
      ical_url: icalUrl,
    })
    if (error) {
      setError(error.message)
    } else {
      setName('')
      setIcalUrl('')
      setSuccess('Feed added!')
      await loadFeeds()
      setTimeout(() => setSuccess(''), 3000)
    }
    setSaving(false)
  }

  async function deleteFeed(id: string) {
    const supabase = createClient()
    await supabase.from('feeds').delete().eq('id', id)
    setFeeds(f => f.filter(x => x.id !== id))
  }

  async function syncFeed(id: string) {
    setSyncing(id)
    setError('')
    try {
      const res = await fetch(`/api/sync?feedId=${id}`, { method: 'POST' })
      const json = await res.json()
      if (!res.ok) {
        setError(`Sync failed: ${json.error ?? res.statusText}`)
      } else {
        const result = json.results?.[0]
        if (result?.error) {
          setError(`Sync error: ${result.error}`)
        } else {
          setSuccess(`Synced ${result?.synced ?? 0} events`)
          setTimeout(() => setSuccess(''), 4000)
        }
      }
    } catch (e) {
      setError(`Network error: ${String(e)}`)
    }
    await loadFeeds()
    setSyncing(null)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="text-xl font-bold text-slate-900">🏆 SportsHub</Link>
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">← Back to dashboard</Link>
      </nav>

      <div className="max-w-lg mx-auto px-6 py-10">
        {isOnboarding && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 text-sm text-blue-800">
            <strong>Welcome!</strong> Add your GameChanger and/or Crossbar calendar feeds below to get started.
          </div>
        )}

        <h1 className="text-2xl font-bold text-slate-900 mb-1">Calendar Feeds</h1>
        <p className="text-slate-500 text-sm mb-8">Connect your team calendars and we&apos;ll keep them synced.</p>

        {/* Add feed form */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-8">
          <h2 className="font-semibold text-slate-800 mb-4">Add a feed</h2>
          <form onSubmit={addFeed} className="space-y-4">
            {error && <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg">{error}</div>}
            {success && <div className="bg-green-50 text-green-700 text-sm px-4 py-3 rounded-lg">{success}</div>}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Team name</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Jake's Baseball Team"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">App</label>
              <div className="flex gap-2">
                {APP_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAppType(opt.value)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      appType === opt.value
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.emoji} {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Calendar URL (.ics)</label>
              <input
                type="text"
                required
                value={icalUrl}
                onChange={e => setIcalUrl(e.target.value.replace(/^webcal:\/\//i, 'https://'))}
                placeholder="https:// or webcal://..."
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-slate-400 mt-1.5">{HELP[appType as keyof typeof HELP]}</p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm"
            >
              {saving ? 'Adding…' : 'Add feed'}
            </button>
          </form>
        </div>

        {/* Existing feeds */}
        <h2 className="font-semibold text-slate-800 mb-3">Your feeds</h2>
        {loading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : feeds.length === 0 ? (
          <p className="text-slate-400 text-sm">No feeds yet. Add one above.</p>
        ) : (
          <div className="space-y-3">
            {feeds.map(feed => {
              const opt = APP_OPTIONS.find(o => o.value === feed.app_type) ?? APP_OPTIONS[2]
              return (
                <div key={feed.id} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${opt.color}`}>
                        {opt.emoji} {opt.label}
                      </span>
                    </div>
                    <p className="font-medium text-slate-800 text-sm truncate">{feed.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {feed.last_synced_at
                        ? `Synced ${new Date(feed.last_synced_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : 'Not synced yet'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => syncFeed(feed.id)}
                      disabled={syncing === feed.id}
                      className="text-xs px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50"
                    >
                      {syncing === feed.id ? '⟳' : '↻ Sync'}
                    </button>
                    <button
                      onClick={() => deleteFeed(feed.id)}
                      className="text-xs px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {feeds.length > 0 && (
          <div className="mt-8 text-center">
            <Link
              href="/dashboard"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors"
            >
              View dashboard →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400">Loading…</div>}>
      <SettingsContent />
    </Suspense>
  )
}
