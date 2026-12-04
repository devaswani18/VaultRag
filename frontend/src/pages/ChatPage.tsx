import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ConversationSummary,
  DocumentRecord,
  QuerySource,
  QueryTrust,
  ResponseLanguage,
  SearchMode,
  clearAllConversations,
  deleteConversation,
  getConversation,
  getPolicies,
  listConversations,
  listDocuments,
  query,
  transcribeAudio,
} from '../api/client'
import {
  Send,
  FileText,
  Bot,
  User as UserIcon,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  HelpCircle,
  X,
  Search,
  Plus,
  Trash2,
  Info,
  Sparkles,
  Mic,
  Square,
  Volume2,
  Clock,
  Zap,
} from 'lucide-react'
import { IconTile } from '../ui/IconTile'
import { EmptyChatIllustration } from '../ui/Illustrations'

const STARTER_PROMPTS = [
  'Summarize our employee leave policy',
  'What are our core security & compliance policies?',
  'Explain how PII and confidentiality are handled',
  'कर्मचारियों की छुट्टी नीति क्या है?',
]

interface ChatMessage {
  id: string
  sender: 'user' | 'assistant'
  text: string
  sources?: QuerySource[]
  trust?: QueryTrust
  scope?: { scoped: boolean; n_docs: number }
  scopeFilenames?: string[]
  pii_in_answer?: boolean
  injection_attempt?: boolean
  search_mode?: SearchMode
  language?: ResponseLanguage
  latency_ms?: number
  cached?: boolean
}

export const ChatPage: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { conversationId } = useParams<{ conversationId?: string }>()

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: 'Hello! Ask any question about your tenant documents, and I will answer with citations grounded in your vault.',
    },
  ])
  const [question, setQuestion] = useState('')
  const [topK, setTopK] = useState(5)
  const [defaultSearchMode, setDefaultSearchMode] = useState<SearchMode>('hybrid')
  const [selectedSearchMode, setSelectedSearchMode] = useState<SearchMode | undefined>(undefined)
  const [selectedLanguage, setSelectedLanguage] = useState<ResponseLanguage>('auto')
  const [multilingualEnabled, setMultilingualEnabled] = useState<boolean>(true)
  const [isLoading, setIsLoading] = useState(false)
  const [queryError, setQueryError] = useState<string | null>(null)

  // Voice recording & Read Aloud state
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null)

  // Conversation history state
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [chatHistoryDays, setChatHistoryDays] = useState<number>(7)
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false)
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false)
  const [currentConversationId, setCurrentConversationId] = useState<string | undefined>(
    conversationId
  )

  // Document scope state
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([])
  const [docNameMap, setDocNameMap] = useState<Record<string, string>>({})
  const [readyDocs, setReadyDocs] = useState<DocumentRecord[]>([])
  const [isDocModalOpen, setIsDocModalOpen] = useState(false)
  const [docSearchQuery, setDocSearchQuery] = useState('')
  const [isLoadingDocs, setIsLoadingDocs] = useState(false)
  const [highlightedSourceKey, setHighlightedSourceKey] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const skipNextHistoryLoadRef = useRef<string | null>(null)
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeakingMsgId(null)
  }, [])

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current)
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  useEffect(() => {
    stopSpeaking()
  }, [currentConversationId, stopSpeaking])

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setQueryError('Read aloud is not supported in this browser.')
      return
    }
    if (speakingMsgId === msg.id) {
      stopSpeaking()
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(msg.text)
    const hasDevanagari = /[\u0900-\u097F]/.test(msg.text)
    const targetLang = msg.language === 'hi' || hasDevanagari ? 'hi-IN' : 'en-IN'
    utterance.lang = targetLang
    const voices =
      typeof window.speechSynthesis.getVoices === 'function'
        ? window.speechSynthesis.getVoices()
        : []
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]))
    if (matchedVoice) {
      utterance.voice = matchedVoice
    }
    utterance.onend = () => setSpeakingMsgId((prev) => (prev === msg.id ? null : prev))
    utterance.onerror = () => setSpeakingMsgId((prev) => (prev === msg.id ? null : prev))
    setSpeakingMsgId(msg.id)
    window.speechSynthesis.speak(utterance)
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [messages, isLoading])

  // Load tenant policy to check chat_history_days
  useEffect(() => {
    let mounted = true
    getPolicies()
      .then((pol) => {
        if (mounted && pol) {
          if (pol.chat_history_days !== undefined) {
            setChatHistoryDays(pol.chat_history_days)
          }
          if (pol.hybrid_search_enabled === false) {
            setDefaultSearchMode('semantic')
          }
          if (pol.multilingual_enabled === false) {
            setMultilingualEnabled(false)
            setSelectedLanguage('en')
          }
        }
      })
      .catch(() => {
        // Fall back to default 7
      })
    return () => {
      mounted = false
    }
  }, [])

  // Load conversations list if history is enabled
  const loadConversations = useCallback(async () => {
    if (chatHistoryDays <= 0) return
    setIsLoadingHistory(true)
    try {
      const resp = await listConversations(50)
      setConversations(resp.conversations || [])
    } catch {
      // ignore
    } finally {
      setIsLoadingHistory(false)
    }
  }, [chatHistoryDays])

  useEffect(() => {
    if (chatHistoryDays > 0) {
      loadConversations()
    }
  }, [chatHistoryDays, loadConversations])

  // Load messages when conversationId changes or on page refresh
  useEffect(() => {
    setCurrentConversationId(conversationId)
    if (!conversationId) {
      setMessages([
        {
          id: 'msg-welcome',
          sender: 'assistant',
          text: 'Hello! Ask any question about your tenant documents, and I will answer with citations grounded in your vault.',
        },
      ])
      return
    }

    // Preserve live sources, snippets, and scores right after submitting the first message
    if (skipNextHistoryLoadRef.current === conversationId) {
      skipNextHistoryLoadRef.current = null
      return
    }

    let isMounted = true
    setIsLoading(true)
    getConversation(conversationId)
      .then((detail) => {
        if (!isMounted) return
        if (detail.messages && detail.messages.length > 0) {
          const loaded: ChatMessage[] = detail.messages.map((m) => ({
            id: `msg-${m.seq}`,
            sender: m.role,
            text: m.text,
            trust: m.trust,
            sources: m.sources,
          }))
          setMessages(loaded)
        } else {
          setMessages([
            {
              id: 'msg-welcome',
              sender: 'assistant',
              text: 'Conversation history loaded.',
            },
          ])
        }
      })
      .catch((err) => {
        if (!isMounted) return
        if (err?.status === 404 || /not found/i.test(String(err?.message || ''))) {
          setCurrentConversationId(undefined)
          setQueryError(null)
          navigateRef.current('/chat', { replace: true })
          return
        }
        setQueryError(err?.message || 'Failed to load conversation')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [conversationId])

  // Handle preselected document navigation from Documents page
  useEffect(() => {
    const state = location.state as { preselectedDoc?: { id: string; filename: string } } | null
    if (state?.preselectedDoc) {
      const doc = state.preselectedDoc
      setSelectedDocIds([doc.id])
      setDocNameMap((prev) => ({ ...prev, [doc.id]: doc.filename }))
    }
  }, [location.state])

  const loadReadyDocs = useCallback(async () => {
    setIsLoadingDocs(true)
    try {
      const docs = await listDocuments()
      const ready = docs.filter((d) => d.status === 'READY')
      setReadyDocs(ready)
      const map: Record<string, string> = {}
      for (const d of ready) {
        const id = d.id || (d as any).doc_id
        if (id) {
          map[id] = d.filename
        }
      }
      setDocNameMap((prev) => ({ ...map, ...prev }))
    } catch {
      // ignore
    } finally {
      setIsLoadingDocs(false)
    }
  }, [])

  const formatRecordTime = (secs: number) => {
    const mins = Math.floor(secs / 60)
    const rem = secs % 60
    return `${mins}:${rem.toString().padStart(2, '0')}`
  }

  const stopRecording = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current)
      recordTimerRef.current = null
    }
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
    setIsRecording(false)
  }, [])

  const handleVoiceToggle = async () => {
    if (isTranscribing || isLoading) return

    if (isRecording) {
      stopRecording()
      return
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setQueryError('Voice recording is not supported in this browser.')
      return
    }

    setQueryError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream
      audioChunksRef.current = []

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
      const chosenType =
        preferredTypes.find(
          (t) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(t)
        ) || ''

      const recorder = chosenType
        ? new MediaRecorder(stream, { mimeType: chosenType })
        : new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data)
        }
      }

      recorder.onstop = async () => {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
        mediaStreamRef.current = null
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current)
          recordTimerRef.current = null
        }

        const mime = recorder.mimeType || chosenType || 'audio/webm'
        const blob = new Blob(audioChunksRef.current, { type: mime })
        audioChunksRef.current = []

        if (blob.size <= 0) {
          return
        }

        setIsTranscribing(true)
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(String(reader.result || ''))
            reader.onerror = () => reject(new Error('Failed to read recorded audio'))
            reader.readAsDataURL(blob)
          })
          const base64Payload = dataUrl.includes(',') ? dataUrl.split(',', 2)[1] : dataUrl
          const res = await transcribeAudio(base64Payload, mime, selectedLanguage)

          if (res.transcript) {
            setQuestion((prev) =>
              (prev.trim() ? `${prev.trim()} ${res.transcript}` : res.transcript).slice(0, 1000)
            )
            setTimeout(() => textareaRef.current?.focus(), 50)
          } else {
            setQueryError('No clear speech detected in the recording. Please try again.')
          }
        } catch (err: any) {
          setQueryError(err?.message || 'Voice transcription failed. Please try again.')
        } finally {
          setIsTranscribing(false)
        }
      }

      setRecordingSeconds(0)
      setIsRecording(true)
      recorder.start(250)
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev + 1 >= 45) {
            stopRecording()
            return 45
          }
          return prev + 1
        })
      }, 1000)
    } catch (err: any) {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
      mediaStreamRef.current = null
      setIsRecording(false)
      setQueryError(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow mic access in browser settings.'
          : err?.message || 'Could not access microphone.'
      )
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = question.trim()
    if (!trimmed || isLoading) return

    setQueryError(null)

    // Add user message
    const userMsgId = `usr-${Date.now()}`
    const newMessages: ChatMessage[] = [
      ...messages,
      { id: userMsgId, sender: 'user', text: trimmed },
    ]
    setMessages(newMessages)
    setQuestion('')
    setIsLoading(true)

    const scopedFilenames =
      selectedDocIds.length > 0
        ? selectedDocIds.map((id) => docNameMap[id] || id)
        : undefined

    const reqStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    try {
      const hasCustomLang = selectedLanguage !== 'auto'
      const resp = await (hasCustomLang
        ? query(
            trimmed,
            topK,
            selectedDocIds.length > 0 ? selectedDocIds : undefined,
            currentConversationId,
            selectedSearchMode,
            selectedLanguage
          )
        : selectedSearchMode
        ? query(
            trimmed,
            topK,
            selectedDocIds.length > 0 ? selectedDocIds : undefined,
            currentConversationId,
            selectedSearchMode
          )
        : query(
            trimmed,
            topK,
            selectedDocIds.length > 0 ? selectedDocIds : undefined,
            currentConversationId
          ))

      const measuredLatencyMs = Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - reqStartMs)
      )

      if (resp.conversation_id && resp.conversation_id !== currentConversationId) {
        skipNextHistoryLoadRef.current = resp.conversation_id
        setCurrentConversationId(resp.conversation_id)
        navigate(`/chat/${resp.conversation_id}`, { replace: true })
        loadConversations()
      }

      const assistantMsgId = `asst-${Date.now()}`
      setMessages([
        ...newMessages,
        {
          id: assistantMsgId,
          sender: 'assistant',
          text: resp.answer,
          sources: resp.sources,
          trust: resp.trust,
          scope: resp.scope,
          scopeFilenames: scopedFilenames,
          pii_in_answer: resp.pii_in_answer,
          injection_attempt: resp.injection_attempt,
          search_mode: resp.search_mode || selectedSearchMode || defaultSearchMode,
          language: resp.language,
          latency_ms: resp.latency_ms ?? measuredLatencyMs,
          cached: resp.cached,
        },
      ])
    } catch (err: any) {
      setQueryError(err?.message || 'Failed to retrieve answer from knowledge vault')
    } finally {
      setIsLoading(false)
      setTimeout(() => textareaRef.current?.focus(), 50)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleNewChat = () => {
    setCurrentConversationId(undefined)
    navigate('/chat')
    setMessages([
      {
        id: 'msg-welcome',
        sender: 'assistant',
        text: 'Hello! Ask any question about your tenant documents, and I will answer with citations grounded in your vault.',
      },
    ])
  }

  const handleDeleteOne = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      await deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.conversation_id !== id))
      if (currentConversationId === id) {
        handleNewChat()
      }
    } catch (err: any) {
      setQueryError(err?.message || 'Failed to delete conversation')
    }
  }

  const handleClearAll = async () => {
    try {
      await clearAllConversations()
      setConversations([])
      setShowClearConfirm(false)
      handleNewChat()
    } catch (err: any) {
      setQueryError(err?.message || 'Failed to clear conversations')
    }
  }

  const formatRelativeDate = (isoStr: string) => {
    try {
      const date = new Date(isoStr)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMins = Math.floor(diffMs / 60000)
      if (diffMins < 1) return 'Just now'
      if (diffMins < 60) return `${diffMins}m ago`
      const diffHours = Math.floor(diffMins / 60)
      if (diffHours < 24) return `${diffHours}h ago`
      const diffDays = Math.floor(diffHours / 24)
      if (diffDays === 1) return 'Yesterday'
      if (diffDays < 7) return `${diffDays}d ago`
      return date.toLocaleDateString()
    } catch {
      return ''
    }
  }

  const renderTrustBadge = (trust?: QueryTrust) => {
    if (!trust) return null

    let colorClass = 'trust-badge-green'
    let label = `High Trust (${(trust.score * 100).toFixed(0)}%)`
    let Icon = ShieldCheck

    if (trust.abstained || trust.score < 0.6) {
      colorClass = 'trust-badge-red'
      label = trust.abstained ? 'Abstained' : `Low Trust (${(trust.score * 100).toFixed(0)}%)`
      Icon = ShieldAlert
    } else if (trust.score < 0.8) {
      colorClass = 'trust-badge-amber'
      label = `Moderate Trust (${(trust.score * 100).toFixed(0)}%)`
      Icon = AlertTriangle
    }

    return (
      <span
        className={`trust-badge ${colorClass}`}
        data-testid="trust-badge"
        data-color={
          trust.abstained || trust.score < 0.6 ? 'red' : trust.score < 0.8 ? 'amber' : 'green'
        }
      >
        <Icon size={12} />
        <span>{label}</span>
      </span>
    )
  }

  return (
    <div className="chat-page-container">
      {/* Sidebar: only rendered when chat_history_days > 0 */}
      {chatHistoryDays > 0 && (
        <aside className="chat-sidebar" data-testid="chat-sidebar">
          <div className="chat-sidebar-header">
            <div className="chat-sidebar-title-row">
              <span className="chat-sidebar-title">Conversations</span>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '0.25rem 0.5rem', fontSize: '0.78rem' }}
                onClick={handleNewChat}
                data-testid="btn-new-chat"
              >
                <Plus size={13} style={{ marginRight: 3 }} />
                New chat
              </button>
            </div>
          </div>

          <div className="chat-sidebar-list" data-testid="chat-sidebar-list">
            {isLoadingHistory && conversations.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                Loading conversations...
              </div>
            ) : conversations.length === 0 ? (
              <div style={{ padding: '1.25rem 0.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No prior conversations
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.conversation_id === currentConversationId
                return (
                  <div
                    key={conv.conversation_id}
                    className={`chat-sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() => navigate(`/chat/${conv.conversation_id}`)}
                    data-testid={`conversation-item-${conv.conversation_id}`}
                  >
                    <div className="chat-sidebar-item-content">
                      <span className="chat-sidebar-item-title" title={conv.title}>
                        {conv.title || 'Conversation'}
                      </span>
                      <span className="chat-sidebar-item-date">
                        {formatRelativeDate(conv.updated_at || conv.created_at)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="chat-sidebar-item-delete"
                      onClick={(e) => handleDeleteOne(e, conv.conversation_id)}
                      data-testid={`btn-delete-conv-${conv.conversation_id}`}
                      title="Delete conversation"
                      aria-label="Delete conversation"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )
              })
            )}
          </div>

          <div className="chat-sidebar-footer">
            {conversations.length > 0 && (
              <button
                type="button"
                className="btn-secondary btn-clear-history-danger"
                style={{ width: '100%', fontSize: '0.78rem', padding: '0.3rem 0.6rem' }}
                onClick={() => setShowClearConfirm(true)}
                data-testid="btn-clear-all-history"
              >
                Clear all history
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Area */}
      <div className="chat-layout" style={{ flex: 1, minWidth: 0 }}>
        <div className="page-title-row page-hero-banner banner-hue-blue" style={{ marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <IconTile icon={Bot} hue="blue" size={20} boxSize={42} />
            <div>
              <h1>Knowledge Vault Query</h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Grounded multi-tenant search across your authorized documents
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label
              htmlFor="select-search-mode"
              style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
            >
              Retrieval:
            </label>
            <select
              id="select-search-mode"
              className="form-input"
              style={{ width: 'auto', padding: '0.35rem 0.6rem' }}
              value={selectedSearchMode ?? defaultSearchMode}
              onChange={(e) => setSelectedSearchMode(e.target.value as SearchMode)}
              disabled={isLoading}
              data-testid="select-search-mode"
            >
              <option value="hybrid">Hybrid (Vector + BM25)</option>
              <option value="semantic">Semantic (Vector)</option>
              <option value="keyword">Keyword (Exact / BM25)</option>
            </select>

            <label
              htmlFor="select-top-k"
              style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
            >
              Max Chunks (Top-K):
            </label>
            <select
              id="select-top-k"
              className="form-input"
              style={{ width: 'auto', padding: '0.35rem 0.6rem' }}
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              disabled={isLoading}
              data-testid="select-topk"
            >
              {[1, 3, 5, 8, 10].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            {multilingualEnabled && (
              <>
                <label
                  htmlFor="select-language"
                  style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}
                >
                  Language:
                </label>
                <select
                  id="select-language"
                  className="form-input"
                  style={{ width: 'auto', padding: '0.35rem 0.6rem' }}
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value as ResponseLanguage)}
                  disabled={isLoading}
                  data-testid="select-language"
                >
                  <option value="auto">Auto (EN / HI)</option>
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </>
            )}
          </div>
        </div>

        {/* History retention notice: strictly when history is enabled */}
        {chatHistoryDays > 0 && (
          <div className="chat-history-note" data-testid="chat-history-note">
            <Info size={13} />
            <span>{`History is kept for ${chatHistoryDays} days and is visible only to you.`}</span>
          </div>
        )}

        {queryError && (
          <div className="error-banner" data-testid="chat-error-banner" role="alert">
            <AlertCircle size={16} style={{ display: 'inline', marginRight: 6 }} />
            {queryError}
          </div>
        )}

        {/* Messages Scroll Area */}
        <div className="chat-history" data-testid="chat-history">
          {messages.map((msg) => {
            const isAbstained = Boolean(msg.trust?.abstained)
            const isPartial = Boolean(msg.trust?.partial)

            return (
              <div
                key={msg.id}
                className={`chat-message ${msg.sender}`}
                data-testid={`chat-message-${msg.sender}`}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    marginBottom: '0.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {msg.sender === 'assistant' ? (
                      <>
                        <Bot size={14} color="var(--accent-primary-hover)" />
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: 'var(--accent-primary-hover)',
                          }}
                        >
                          VaultRAG Assistant
                        </span>
                      </>
                    ) : (
                      <>
                        <UserIcon size={14} color="var(--text-secondary)" />
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          You
                        </span>
                      </>
                    )}
                  </div>

                  {/* Trust, Language & Read Aloud controls for assistant messages */}
                  {msg.sender === 'assistant' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <button
                        type="button"
                        className={`btn-speak ${speakingMsgId === msg.id ? 'speaking' : ''}`}
                        onClick={() => handleToggleSpeak(msg)}
                        data-testid={`btn-speak-${msg.id}`}
                        title={speakingMsgId === msg.id ? 'Stop reading aloud' : 'Read answer aloud'}
                        aria-label={speakingMsgId === msg.id ? 'Stop reading aloud' : 'Read answer aloud'}
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <Square size={10} fill="currentColor" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 size={12} />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                      {msg.language && (
                        <span
                          className="badge badge-info"
                          data-testid="message-language-badge"
                          style={{ fontSize: '0.68rem', padding: '0.12rem 0.45rem' }}
                        >
                          {msg.language === 'hi' ? 'हिन्दी' : 'EN'}
                        </span>
                      )}
                      {renderTrustBadge(msg.trust)}
                    </div>
                  )}
                </div>

                {/* Trust-ribbon styled bubble */}
                <div
                  className={`message-bubble ${isAbstained ? 'message-abstained trust-ribbon-coral' : msg.sender === 'assistant' && msg.trust ? (isPartial ? 'trust-ribbon-sunshine' : msg.trust.score >= 0.8 ? 'trust-ribbon-green' : 'trust-ribbon-sunshine') : ''}`}
                  data-testid={isAbstained ? 'message-abstained' : 'message-bubble'}
                  style={{ whiteSpace: 'pre-wrap' }}
                >
                  {msg.id === 'msg-welcome' && messages.length === 1 && (
                    <div className="welcome-illustration-wrap">
                      <EmptyChatIllustration />
                    </div>
                  )}
                  {msg.text}
                </div>

                {/* Starter Prompt Suggestions on fresh chat */}
                {msg.id === 'msg-welcome' && messages.length === 1 && (
                  <div className="starter-prompts-row" data-testid="starter-prompts-row">
                    {STARTER_PROMPTS.map((prompt, pIdx) => {
                      const chipHue = ['blue', 'aqua', 'green', 'pink'][pIdx % 4]
                      return (
                        <button
                          key={prompt}
                          type="button"
                          className={`starter-prompt-chip chip-hue-${chipHue}`}
                          onClick={() => {
                            setQuestion(prompt)
                            textareaRef.current?.focus()
                          }}
                        >
                          <Sparkles size={13} />
                          <span>{prompt}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* Visual Faithfulness Meter Bar + Latency & Cache Badges */}
                {msg.sender === 'assistant' && (msg.trust || typeof msg.latency_ms === 'number' || msg.cached) && (
                  <div className="faithfulness-meter">
                    {msg.trust && (
                      <>
                        <span>Faithfulness:</span>
                        <div className="faithfulness-meter-track">
                          <div
                            className="faithfulness-meter-fill"
                            style={{
                              width: `${Math.min(100, Math.max(0, Math.round(msg.trust.score * 100)))}%`,
                              backgroundColor:
                                msg.trust.abstained || msg.trust.score < 0.6
                                  ? 'var(--danger)'
                                  : msg.trust.score < 0.8
                                  ? 'var(--warning)'
                                  : 'var(--success)',
                            }}
                          />
                        </div>
                        <strong style={{ color: 'var(--text-secondary)' }}>
                          {(msg.trust.score * 100).toFixed(0)}%
                        </strong>
                      </>
                    )}
                    {typeof msg.latency_ms === 'number' && (
                      <span className="latency-badge" data-testid="latency-badge">
                        <Clock size={11} />
                        {msg.latency_ms >= 1000
                          ? `${(msg.latency_ms / 1000).toFixed(1)}s`
                          : `${Math.round(msg.latency_ms)}ms`}
                      </span>
                    )}
                    {msg.cached && (
                      <span className="cache-badge" data-testid="cache-hit-badge">
                        <Zap size={11} />
                        Cached
                      </span>
                    )}
                  </div>
                )}

                {/* Answered from scope plain text display */}
                {msg.sender === 'assistant' && (msg.sources || msg.trust) && (
                  <div
                    className="message-scope-answered-from"
                    data-testid="message-scope-text"
                    style={{
                      fontSize: '0.8rem',
                      color: 'var(--text-secondary)',
                      marginTop: '0.35rem',
                      marginBottom: '0.35rem',
                    }}
                  >
                    Answered from:{' '}
                    {msg.sources && msg.sources.length > 0
                      ? Array.from(new Set(msg.sources.map((s) => s.filename))).join(', ')
                      : msg.scopeFilenames && msg.scopeFilenames.length > 0
                      ? msg.scopeFilenames.join(', ')
                      : 'All documents I can access'}
                  </div>
                )}

                {/* Visible Note when Partial */}
                {isPartial && (
                  <div className="partial-note-banner" data-testid="partial-note-banner">
                    <AlertTriangle size={14} style={{ display: 'inline', marginRight: 4 }} />
                    <span>
                      Note: Some unverified statements were removed from this response.
                    </span>
                  </div>
                )}

                {/* "Why this answer?" Panel */}
                {msg.sender === 'assistant' && (msg.sources || msg.trust) && (
                  <details className="why-this-answer-panel" data-testid="why-this-answer-panel">
                    <summary className="why-this-answer-trigger" data-testid="why-this-answer-trigger">
                      <HelpCircle size={13} />
                      <span>Why this answer?</span>
                      {msg.trust && (
                        <span className="why-trust-score-pill">
                          Trust: {(msg.trust.score * 100).toFixed(0)}%
                        </span>
                      )}
                    </summary>

                    <div className="why-this-answer-content" data-testid="why-this-answer-content">
                      {/* Policy Notes */}
                      <div className="why-policy-notes" data-testid="why-policy-notes">
                        <div className="why-section-label">Policy & Trust Breakdown:</div>
                        <ul className="why-notes-list">
                          <li>
                            <strong>Faithfulness score:</strong> {(Number(msg.trust?.score || 0) * 100).toFixed(0)}%
                            {msg.trust?.grounded ? ' (Fully grounded in source documents)' : ' (Under strict verification)'}
                          </li>
                          {msg.search_mode && (
                            <li>
                              <strong>Retrieval strategy:</strong>{' '}
                              {msg.search_mode === 'hybrid'
                                ? 'Hybrid RRF (Dense Vector + BM25 Keyword)'
                                : msg.search_mode === 'keyword'
                                ? 'Keyword Lexical (Okapi BM25)'
                                : 'Dense Semantic Vector'}
                            </li>
                          )}
                          {msg.language && (
                            <li>
                              <strong>Response language:</strong>{' '}
                              {msg.language === 'hi' ? 'Hindi (हिन्दी)' : 'English'}
                            </li>
                          )}
                          {msg.pii_in_answer && (
                            <li className="why-note-warning" data-testid="why-note-pii">
                              Sensitive data (PII) findings detected and redacted in accordance with tenant privacy policy.
                            </li>
                          )}
                          {msg.trust?.partial && (
                            <li className="why-note-warning" data-testid="why-note-partial">
                              Some unverified statements were removed to preserve ground truth.
                            </li>
                          )}
                          {msg.trust?.abstained && (
                            <li className="why-note-danger" data-testid="why-note-abstained">
                              Model safely abstained due to insufficient context or faithfulness below threshold.
                            </li>
                          )}
                          {msg.injection_attempt && (
                            <li className="why-note-danger" data-testid="why-note-injection">
                              Security scan detected and neutralized a potential prompt injection attempt.
                            </li>
                          )}
                        </ul>
                      </div>

                      {/* Sources with Trust Score */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="why-sources-section">
                          <div className="why-section-label">Sources Used ({msg.sources.length}):</div>
                          <div className="why-sources-list">
                            {msg.sources.map((src, sIdx) => (
                              <div key={`${src.chunk_id}-${sIdx}`} className="why-source-card" data-testid="why-source-item">
                                <div className="why-source-header">
                                  <span className="why-source-filename">
                                    <FileText size={12} style={{ display: 'inline', marginRight: 4 }} />
                                    {src.filename} {src.page !== null ? `(Page ${src.page})` : ''}
                                  </span>
                                  {src.score !== undefined && (
                                    <span className="why-source-score">
                                      Score: {src.score.toFixed(3)}
                                    </span>
                                  )}
                                </div>
                                {src.snippet && (
                                  <div className="why-source-snippet">
                                    "{src.snippet}"
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                )}

                {/* Source chips row */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="source-chips" data-testid="source-chips">
                    {msg.sources.map((src, i) => {
                      const key = `${msg.id}-${i}`
                      return (
                        <button
                          key={`chip-${src.chunk_id}-${i}`}
                          type="button"
                          className="source-chip source-chip-btn"
                          data-testid="source-chip"
                          onClick={() => {
                            setHighlightedSourceKey(key)
                            document.getElementById(`src-card-${key}`)?.scrollIntoView?.({
                              behavior: 'smooth',
                              block: 'nearest',
                            })
                          }}
                          title="Jump to citation details"
                        >
                          <FileText size={11} style={{ display: 'inline', marginRight: 4 }} />
                          {src.filename}
                          {src.page !== null && ` (p. ${src.page})`}
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* Citations / Sources list details */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="sources-container" data-testid="sources-container">
                    <div className="sources-title">Supporting Citations ({msg.sources.length}):</div>
                    <ul className="sources-list" data-testid="sources-list">
                      {msg.sources.map((src, idx) => {
                        const key = `${msg.id}-${idx}`
                        const isHighlighted = highlightedSourceKey === key
                        return (
                          <li
                            key={`${src.chunk_id}-${idx}`}
                            id={`src-card-${key}`}
                            className={`source-item ${isHighlighted ? 'highlighted' : ''}`}
                            data-testid="source-item"
                          >
                          <div className="source-item-header">
                            <span className="source-filename" data-testid="source-filename">
                              <IconTile icon={FileText} hue="aqua" size={13} boxSize={26} />
                              <span>
                                {src.filename}
                                {src.page !== null && ` (p. ${src.page})`}
                              </span>
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              {src.match_type && (
                                <span
                                  className="badge badge-info"
                                  data-testid="source-match-type"
                                  style={{ fontSize: '0.68rem', padding: '0.12rem 0.4rem' }}
                                >
                                  {src.match_type}
                                </span>
                              )}
                              {src.score !== undefined && (
                                <span className="source-score" data-testid="source-score">
                                  Score: {src.score.toFixed(3)}
                                </span>
                              )}
                            </div>
                          </div>
                          {src.snippet && (
                            <div className="source-snippet" data-testid="source-snippet">
                              &ldquo;{src.snippet}&rdquo;
                            </div>
                          )}
                        </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}

          {isLoading && (
            <div className="chat-message assistant" data-testid="chat-loading-indicator">
              <div
                className="message-bubble"
                style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}
              >
                <span className="typing-dots" aria-hidden="true">
                  <span className="typing-dot dot-blue" />
                  <span className="typing-dot dot-aqua" />
                  <span className="typing-dot dot-green" />
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>
                  Searching vault and generating grounded answer...
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Document Scope Control Bar */}
        <div
          className="chat-scope-bar"
          data-testid="chat-scope-bar"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.45rem 0.75rem',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label
              htmlFor="search-in-select"
              style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}
            >
              Search in:
            </label>
            <select
              id="search-in-select"
              className="form-input"
              style={{ width: 'auto', padding: '0.25rem 0.6rem', fontSize: '0.82rem' }}
              value={selectedDocIds.length > 0 ? 'selected' : 'all'}
              onChange={(e) => {
                if (e.target.value === 'selected') {
                  loadReadyDocs()
                  setIsDocModalOpen(true)
                } else {
                  setSelectedDocIds([])
                }
              }}
              data-testid="select-search-in"
            >
              <option value="all">All documents I can access</option>
              <option value="selected">Selected documents</option>
            </select>
          </div>

          {selectedDocIds.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span
                className="scope-chip"
                data-testid="scope-chip"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0.55rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-hover)',
                  border: '1px solid var(--border-strong)',
                  fontSize: '0.8rem',
                  color: 'var(--text-primary)',
                }}
              >
                <span>{`Searching ${selectedDocIds.length} document${selectedDocIds.length > 1 ? 's' : ''}`}</span>
                <button
                  type="button"
                  onClick={() => setSelectedDocIds([])}
                  data-testid="btn-clear-scope"
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    color: 'var(--text-secondary)',
                  }}
                  title="Clear document scope"
                  aria-label="Clear document scope"
                >
                  <X size={13} />
                </button>
              </span>
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                onClick={() => {
                  loadReadyDocs()
                  setIsDocModalOpen(true)
                }}
                data-testid="btn-edit-scope"
              >
                Change
              </button>
            </div>
          )}
        </div>

        {/* Clear All History Confirmation Modal */}
        {showClearConfirm && (
          <div
            className="modal-backdrop"
            data-testid="clear-history-modal"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
            }}
          >
            <div
              className="modal-card"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-md)',
                padding: '1.25rem',
                width: '90%',
                maxWidth: 420,
              }}
            >
              <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem', fontWeight: 600 }}>
                Clear Conversation History?
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
                This will permanently delete all your conversation history and messages across all sessions. This action cannot be undone.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem' }}
                  onClick={() => setShowClearConfirm(false)}
                  data-testid="btn-cancel-clear-history"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem', backgroundColor: 'var(--status-failed)' }}
                  onClick={handleClearAll}
                  data-testid="btn-confirm-clear-history"
                >
                  Clear All
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Document Selection Modal */}
        {isDocModalOpen && (
          <div
            className="modal-backdrop"
            data-testid="doc-scope-modal"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
            }}
          >
            <div
              className="modal-card"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                borderRadius: 'var(--radius-md)',
                padding: '1.25rem',
                width: '90%',
                maxWidth: 480,
                maxHeight: '80vh',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1rem',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
                  Select Documents to Scope Search
                </h3>
                <button
                  type="button"
                  onClick={() => setIsDocModalOpen(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                  data-testid="btn-close-scope-modal"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Filter Search Box */}
              <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%', paddingLeft: '2rem' }}
                  placeholder="Search documents by filename..."
                  value={docSearchQuery}
                  onChange={(e) => setDocSearchQuery(e.target.value)}
                  data-testid="input-doc-search"
                />
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: '0.7rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
              </div>

              {/* Document list */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.5rem',
                  maxHeight: '300px',
                }}
                data-testid="doc-select-list"
              >
                {isLoadingDocs ? (
                  <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading documents...
                  </div>
                ) : readyDocs.filter((d) =>
                    d.filename.toLowerCase().includes(docSearchQuery.toLowerCase())
                  ).length === 0 ? (
                  <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No matching READY documents found.
                  </div>
                ) : (
                  readyDocs
                    .filter((d) =>
                      d.filename.toLowerCase().includes(docSearchQuery.toLowerCase())
                    )
                    .map((doc) => {
                      const id = doc.id || (doc as any).doc_id
                      const isChecked = selectedDocIds.includes(id)
                      return (
                        <label
                          key={id}
                          data-testid={`doc-select-item-${id}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            padding: '0.4rem 0.5rem',
                            borderRadius: 'var(--radius-sm)',
                            cursor: 'pointer',
                            background: isChecked ? 'var(--bg-surface-hover)' : 'transparent',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            data-testid={`checkbox-doc-${id}`}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedDocIds((prev) => [...prev, id])
                                setDocNameMap((prev) => ({ ...prev, [id]: doc.filename }))
                              } else {
                                setSelectedDocIds((prev) => prev.filter((i) => i !== id))
                              }
                            }}
                          />
                          <span
                            style={{
                              fontSize: '0.86rem',
                              color: 'var(--text-primary)',
                              wordBreak: 'break-all',
                            }}
                          >
                            {doc.filename}
                          </span>
                        </label>
                      )
                    })
                )}
              </div>

              {/* Modal Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: '1rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {selectedDocIds.length} selected
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {selectedDocIds.length > 0 && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
                      onClick={() => setSelectedDocIds([])}
                      data-testid="btn-modal-clear-all"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}
                    onClick={() => setIsDocModalOpen(false)}
                    data-testid="btn-modal-done"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Input bar */}
        <form onSubmit={handleSubmit} className="chat-input-bar">
          <textarea
            ref={textareaRef}
            className="chat-input-textarea"
            placeholder={
              isRecording
                ? 'Recording voice question... Click Stop when finished'
                : isTranscribing
                ? 'Transcribing voice question...'
                : 'Ask a question in English, Hindi, or Hinglish... (Press Enter to send)'
            }
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading || isTranscribing}
            rows={1}
            maxLength={1000}
            data-testid="input-chat-question"
          />
          <button
            type="button"
            className={`btn-mic ${isRecording ? 'recording' : ''}`}
            onClick={handleVoiceToggle}
            disabled={isLoading || isTranscribing}
            data-testid="btn-voice-mic"
            title={
              isRecording
                ? 'Stop recording'
                : 'Record voice question (English, Hindi, or Hinglish)'
            }
            aria-label={isRecording ? 'Stop voice recording' : 'Record voice question'}
          >
            {isTranscribing ? (
              <>
                <span className="spinner" />
                <span>...</span>
              </>
            ) : isRecording ? (
              <>
                <Square size={14} fill="currentColor" />
                <span>{formatRecordTime(recordingSeconds)}</span>
              </>
            ) : (
              <Mic size={18} />
            )}
          </button>
          <button
            type="submit"
            className="btn-send"
            disabled={isLoading || isRecording || isTranscribing || !question.trim()}
            data-testid="btn-chat-send"
          >
            {isLoading ? (
              <span className="spinner" />
            ) : (
              <>
                <Send size={16} />
                <span>Send</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
