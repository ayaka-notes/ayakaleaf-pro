import { useCallback, useEffect, useRef, useState } from 'react'
import getMeta from '@/utils/meta'
import {
  ChatSession,
  SessionError,
  sessionRequest,
  sessionsUrl,
  type SessionInfo,
} from './session'

export default function useSessions(projectId: string) {
  const url = sessionsUrl(projectId)
  const key = `workbench.lastSession.${getMeta('ol-user_id')}.${projectId}`
  const [history, setHistory] = useState<SessionInfo[]>([])
  const [drawer, setDrawer] = useState(false)
  const [loading, setLoading] = useState(false)
  const [last] = useState(() => {
    try {
      return localStorage.getItem(key) || ''
    } catch {
      return ''
    }
  })
  const [opening, setOpening] = useState(last)
  const [restoring, setRestoring] = useState(Boolean(last))
  const [error, setError] = useState('')
  const [mutating, setMutating] = useState(false)
  const request = useRef(0)
  const listRequest = useRef(0)
  const notify = useCallback((info?: SessionInfo) => {
    setHistory((previous) =>
      info
        ? [info, ...previous.filter((item) => item.sessionId !== info.sessionId)]
        : [...previous]
    )
  }, [])
  const [chats, setChats] = useState(() => [new ChatSession(projectId, notify)])
  const active = chats[0]
  const live = useRef(chats)
  live.current = chats

  const activate = useCallback((chat: ChatSession) => {
    request.current++
    setRestoring(false)
    setOpening('')
    setDrawer(false)
    setError('')
    setChats((previous) => [
      chat,
      ...previous.filter((item) => item.id !== chat.id && (item.busy || item.error)),
    ])
  }, [])

  useEffect(() => {
    if (restoring || (error && !active.info)) return
    try {
      if (active.info) localStorage.setItem(key, active.id)
      else localStorage.removeItem(key)
    } catch {}
  }, [active, active.info, key, restoring, error])

  const open = useCallback(
    async (id: string, reload = false) => {
      const existing = live.current.find((item) => item.id === id)
      if (existing && (!reload || existing.busy)) return activate(existing)
      const token = ++request.current
      setOpening(id)
      setError('')
      try {
        const { session } = await sessionRequest(`${url}/${encodeURIComponent(id)}`)
        if (token !== request.current) return
        if (existing?.busy) return activate(existing)
        existing?.dispose()
        const chat = new ChatSession(projectId, notify, session)
        notify(chat.info)
        activate(chat)
      } catch (error) {
        if (token !== request.current) return
        if (error instanceof SessionError && error.status === 404) {
          try {
            if (localStorage.getItem(key) === id) localStorage.removeItem(key)
          } catch {}
          setHistory((previous) => previous.filter((item) => item.sessionId !== id))
          setError('This session no longer exists.')
        } else {
          setError('Could not restore this conversation. Open AI sessions to retry.')
        }
      } finally {
        if (token === request.current) {
          setOpening('')
          setRestoring(false)
        }
      }
    },
    [activate, key, notify, projectId, url]
  )

  useEffect(() => {
    live.current.forEach((chat) => chat.attach())
    if (last) void open(last)
    const save = () => live.current.forEach((chat) => void chat.flush(true))
    window.addEventListener('pagehide', save)
    return () => {
      request.current++
      listRequest.current++
      window.removeEventListener('pagehide', save)
      live.current.forEach((chat) => chat.detach())
    }
  }, [last, open])

  async function refresh() {
    const token = ++listRequest.current
    setLoading(true)
    setError('')
    try {
      const { sessions }: { sessions: SessionInfo[] } = await sessionRequest(url)
      if (token !== listRequest.current) return
      const merged = new Map(sessions.map((info) => [info.sessionId, info]))
      for (const chat of live.current) {
        const remote = merged.get(chat.id)
        if (
          chat.info &&
          (chat.busy || chat.error || (remote && chat.info.revision > remote.revision))
        ) {
          merged.set(chat.id, chat.info)
        }
      }
      setHistory(
        [...merged.values()].sort((first, second) =>
          second.updatedAt.localeCompare(first.updatedAt)
        )
      )
    } catch {
      if (token === listRequest.current)
        setError('Could not load sessions. Please try again.')
    } finally {
      if (token === listRequest.current) setLoading(false)
    }
  }

  function toggle() {
    request.current++
    setRestoring(false)
    setOpening('')
    if (!drawer) void refresh()
    setDrawer(!drawer)
  }

  function start() {
    activate(new ChatSession(projectId, notify))
  }

  async function change(info: SessionInfo, title?: string) {
    const chat = chats.find((item) => item.id === info.sessionId)
    if (chat?.busy || mutating) return
    listRequest.current++
    setLoading(false)
    setMutating(true)
    setError('')
    const endpoint = `${url}/${encodeURIComponent(info.sessionId)}`
    try {
      if (title !== undefined) {
        const body = JSON.stringify({
          title,
          revision: chat?.info?.revision ?? info.revision,
        })
        const { session } = await sessionRequest(endpoint, 'PATCH', body)
        chat?.renamed(session)
        notify(session)
      } else {
        await sessionRequest(endpoint, 'DELETE')
        chat?.dispose()
        setHistory((previous) =>
          previous.filter((item) => item.sessionId !== info.sessionId)
        )
        if (chat === active) start()
        else setChats((previous) => previous.filter((item) => item !== chat))
      }
    } catch {
      setError('Could not update this session. Refresh the list and try again.')
    } finally {
      setMutating(false)
    }
  }

  return {
    active,
    chats,
    history,
    drawer,
    error,
    opening,
    loading,
    mutating,
    toggle,
    refresh,
    change,
    start,
    open,
  }
}
