'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { format, isToday, isTomorrow, isPast, startOfDay } from 'date-fns'

type Event = {
  id: string
  feed_id: string
  title: string
  start_time: string
  end_time: string | null
  location: string | null
  description: string | null
  feeds: {
    name: string
    app_type: string
  }
}

type GroupedEvents = {
  label: string
  date: Date
  events: Event[]
}

const APP_COLORS: Record<string, { bg: string; dot: string; badge: string }> = {
  gamechanger: { bg: 'border-l-green-400', dot: 'bg-green-400', badge: 'bg-green-100 text-green-700' },
  crossbar:    { bg: 'border-l-blue-400',  dot: 'bg-blue-400',  badge: 'bg-blue-100 text-blue-700'  },
  other:       { bg: 'border-l-slate-300', dot: 'bg-slate-400', badge: 'bg-slate-100 text-slate-600' },
}

const APP_EMOJI: Record<string, string> = {
  gamechanger: '⚾',
  crossbar: '🏒',
  other: '📅',
}

function dayLabel(date: Date): string {
  if (isToday(date)) return 'Today'
  if (isTomorrow(date)) return 'Tomorrow'
  return format(date, 'EEEE, MMMM d')
}

function groupByDay(events: Event[]): GroupedEvents[] {
  const map = new Map<string, { date: Date; events: Event[] }>()
  for (const ev of events) {
    const d = startOfDay(new Date(ev.start_time))
    const key = d.toISOString()
    if (!map.has(key)) map.set(key, { date: d, events: [] })
    map.get(key)!.events.push(ev)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => ({ label: dayLabel(v.date), date: v.date, events: v.events }))
}

export default function DashboardPage() {
  const router = useRouter()
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [hasFeed, setHasFeed] = useState(true)
  const [userName, setUserName] = useState('')
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming')

  const loadData = useCallback(async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    setUserName(user.user_metadata?.full_name?.split(' ')[0] ?? '')

    const { data: feeds } = await supabase.from('feeds').select('id').eq('user_id', user.id)
    if (!feeds || feeds.length === 0) { setHasFeed(false); setLoading(false); return }
    setHasFeed(true)

    const { data } = await supabase
      .from('events')
      .select('*, feeds(name, app_type)')
      .eq('user_id', user.id)
      .order('start_time', { ascending: true })

    setEvents((data as Event[]) ?? [])
    setLoading(false)
  }, [router])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function syncAll() {
    setSyncing(true)
    await fetch('/api/sync', { method: 'POST' })
    await loadData()
    setSyncing(false)
  }

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
  }

  const now = new Date()
  const filtered = filter === 'upcoming'
    ? events.filter(e => new Date(e.start_time) >= startOfDay(now))
    : events

  const grouped = groupByDay(filtered)
  const pastToday = events.filter(e => isPast(new Date(e.start_time)) && isToday(new Date(e.start_time)))

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Nav */}
      <nav className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <span className="text-xl font-bold text-slate-900">🏆 SportsHub</span>
        <div className="flex items-center gap-3">
          <button
            onClick={syncAll}
            disabled={syncing}
            className="text-sm px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50 flex items-center gap-1"
          >
            <span className={syncing ? 'animate-spin inline-block' : ''}>↻</span>
            {syncing ? 'Syncing…' : 'Sync all'}
          </button>
          <Link href="/settings" className="text-sm px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors">
            ⚙ Settings
          </Link>
          <button onClick={signOut} className="text-sm text-slate-400 hover:text-slate-600 transition-colors">
            Sign out
          </button>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            {userName ? `Hey ${userName} 👋` : 'Your schedule'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">All games and practices in one place</p>
        </div>

        {/* No feeds state */}
        {!loading && !hasFeed && (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">📅</div>
            <h2 className="text-lg font-semibold text-slate-800 mb-2">No feeds connected yet</h2>
            <p className="text-slate-500 text-sm mb-6">Add your GameChanger or Crossbar calendar to get started.</p>
            <Link href="/settings?onboarding=true" className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors text-sm">
              Add a calendar feed
            </Link>
          </div>
        )}

        {/* Filter tabs */}
        {!loading && hasFeed && (
          <>
            <div className="flex gap-2 mb-6">
              {(['upcoming', 'all'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    filter === f
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f === 'upcoming' ? 'Upcoming' : 'All events'}
                </button>
              ))}
              {pastToday.length > 0 && filter === 'upcoming' && (
                <span className="text-xs text-slate-400 self-center ml-1">
                  {pastToday.length} earlier today hidden
                </span>
              )}
            </div>

            {/* Event list */}
            {loading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-white rounded-xl h-24 animate-pulse border border-slate-100" />
                ))}
              </div>
            ) : grouped.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <div className="text-4xl mb-3">🎉</div>
                <p className="font-medium">No upcoming events</p>
                <p className="text-sm mt-1">Check back after a sync or view all events.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {grouped.map(group => (
                  <div key={group.date.toISOString()}>
                    <h2 className={`text-sm font-semibold mb-3 ${
                      isToday(group.date) ? 'text-blue-600' : 'text-slate-400'
                    }`}>
                      {group.label}
                    </h2>
                    <div className="space-y-3">
                      {group.events.map(ev => {
                        const appType = ev.feeds?.app_type ?? 'other'
                        const colors = APP_COLORS[appType] ?? APP_COLORS.other
                        const emoji = APP_EMOJI[appType] ?? '📅'
                        const start = new Date(ev.start_time)
                        const end = ev.end_time ? new Date(ev.end_time) : null
                        const timeStr = format(start, 'h:mm a') + (end ? ` – ${format(end, 'h:mm a')}` : '')

                        return (
                          <div
                            key={ev.id}
                            className={`bg-white rounded-xl border border-slate-100 border-l-4 ${colors.bg} shadow-sm p-4`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 text-sm leading-snug">{ev.title}</p>
                                <p className="text-slate-500 text-xs mt-1">{timeStr}</p>
                                {ev.location && (
                                  <p className="text-slate-400 text-xs mt-0.5 truncate">📍 {ev.location}</p>
                                )}
                                {ev.description && (
                                  <p className="text-slate-400 text-xs mt-1 line-clamp-2">{ev.description}</p>
                                )}
                              </div>
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${colors.badge}`}>
                                {emoji} {ev.feeds?.name}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
