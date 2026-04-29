import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import ical, { VEvent } from 'node-ical'

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const feedId = req.nextUrl.searchParams.get('feedId')

  let feedsQuery = supabase.from('feeds').select('*').eq('user_id', user.id)
  if (feedId) feedsQuery = feedsQuery.eq('id', feedId)

  const { data: feeds, error: feedsError } = await feedsQuery
  if (feedsError || !feeds) return NextResponse.json({ error: 'Failed to load feeds' }, { status: 500 })

  const results = []

  for (const feed of feeds) {
    try {
      const url = feed.ical_url.replace(/^webcal:\/\//i, 'https://')

      // Fetch the raw iCal text ourselves, then parse — avoids node-ical's
      // bundled HTTP client which conflicts with the Next.js server runtime.
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status} fetching calendar`)
      const icsText = await response.text()

      const events = ical.sync.parseICS(icsText)
      const toUpsert = []

      for (const key in events) {
        const ev = events[key]
        if (!ev || ev.type !== 'VEVENT') continue
        const vevent = ev as VEvent

        const startTime = vevent.start ? new Date(vevent.start).toISOString() : null
        const endTime = vevent.end ? new Date(vevent.end).toISOString() : null
        if (!startTime) continue

        toUpsert.push({
          feed_id: feed.id,
          user_id: user.id,
          uid: vevent.uid ?? key,
          title: vevent.summary ?? 'Untitled Event',
          start_time: startTime,
          end_time: endTime,
          location: vevent.location ?? null,
          description: vevent.description ?? null,
          last_updated: new Date().toISOString(),
        })
      }

      if (toUpsert.length > 0) {
        await supabase
          .from('events')
          .upsert(toUpsert, { onConflict: 'feed_id,uid' })
      }

      await supabase
        .from('feeds')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', feed.id)

      results.push({ feedId: feed.id, synced: toUpsert.length })
    } catch (err) {
      results.push({ feedId: feed.id, error: String(err) })
    }
  }

  return NextResponse.json({ results })
}
