import { useEffect, useRef, useState } from 'react'
import MarkdownContent from '../components/MarkdownContent.jsx'

import {
  ArrowUp,
  Bot,
  BrainCircuit,
  Database,
  LoaderCircle,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  UserRound,
  WandSparkles,
} from 'lucide-react'

import {
  askResearchQuestion,
  getApiErrorMessage,
} from '../services/api.js'

const RETRIEVAL_COUNT = 5

const SUGGESTED_QUESTIONS = [
  'Which video game genre has the highest global sales?',
  'Which gaming platforms have the highest global sales?',
  'How do regional video game sales compare?',
  'Which publishers have the strongest market performance?',
]

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    "Hello! I'm GameScope Intelligence. Ask me about video game sales, genres, platforms, publishers, or market trends. I can calculate rankings from the complete cleaned dataset and explain broader industry topics using the project knowledge base.",
  local: true,
}

function cleanAnswerForDisplay(value) {
  return String(value ?? '')
    // Hide inline source markers such as [S1], [S2] and [S1, S2].
    .replace(/\[S\d+\]\([^)]*\)/gi, '')
    .replace(/\s*\[(?:S\d+)(?:\s*,\s*S\d+)*\]/gi, '')
    // Hide standalone citation headings/lines if a model emits them.
    .replace(/^\s*(?:supporting evidence|sources? consulted)\s*:?\s*$/gim, '')
    .replace(/^\s*\[S\d+\].*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function getQuickReply(rawQuestion) {
  const question = rawQuestion
    .toLowerCase()
    .trim()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|greetings)$/.test(question)) {
    return "Hello! Welcome to GameScope. What would you like to explore in the video game market today?"
  }

  if (/^(what is your name|whats your name|who are you|tell me your name|introduce yourself)$/.test(question)) {
    return "I'm GameScope Intelligence, the AI market research assistant built into this project. I focus on video game sales, genres, platforms, publishers, and industry trends."
  }

  if (/^(what can you do|how can you help|what do you do|help me|help)$/.test(question)) {
    return "I can analyse video game sales, compare platforms and genres, identify leading publishers, explain regional and historical trends, and answer broader questions using the GameScope project knowledge base. Ask a specific question to get started."
  }

  if (/^(how are you|how are you doing)$/.test(question)) {
    return "I'm ready to help you explore the video game market. What would you like to know?"
  }

  if (/^(thank you|thanks|thx|appreciate it)$/.test(question)) {
    return "You're welcome! Send another question whenever you're ready."
  }

  return null
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user'
  const content = isUser
    ? message.content
    : cleanAnswerForDisplay(message.content)

  return (
    <article
      className={`flex w-full items-start gap-3 sm:gap-4 ${isUser ? 'flex-row-reverse' : 'flex-row'
        }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border sm:h-10 sm:w-10 ${isUser
            ? 'border-violet-400/20 bg-violet-400/10 text-violet-300'
            : 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300'
          }`}
        aria-hidden="true"
      >
        {isUser ? <UserRound size={18} /> : <Bot size={19} />}
      </div>

      <div
        className={`flex min-w-0 max-w-[88%] flex-col gap-1.5 sm:max-w-[82%] ${isUser ? 'items-end' : 'items-start'
          }`}
      >
        <span className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          {isUser ? 'You' : 'GameScope Intelligence'}
        </span>

        <div
          className={`min-w-0 rounded-2xl px-4 py-3.5 text-left text-sm leading-7 shadow-sm sm:px-5 ${isUser
              ? 'rounded-tr-md border border-violet-300/20 bg-violet-500/15 text-violet-50'
              : message.error
                ? 'rounded-tl-md border border-rose-400/25 bg-rose-400/10 text-rose-100'
                : 'rounded-tl-md border border-slate-700/80 bg-[#111e33] text-slate-200'
            }`}
        >
          <div className="gamescope-chat-markdown">
            <MarkdownContent content={content} />
          </div>
        </div>

        {!isUser && !message.error && (
          <span className="px-1 text-[10px] text-slate-600">
            {message.local ? 'Quick response' : 'GameScope answer'}
          </span>
        )}
      </div>
    </article>
  )
}

function LoadingMessage() {
  return (
    <div className="flex items-start gap-3 sm:gap-4" aria-live="polite">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300 sm:h-10 sm:w-10">
        <Bot size={19} />
      </div>

      <div className="rounded-2xl rounded-tl-md border border-slate-700/80 bg-[#111e33] px-4 py-3.5">
        <div className="flex items-center gap-2.5 text-sm text-slate-400">
          <LoaderCircle size={16} className="animate-spin text-cyan-300" />
          <span>Thinking through your question…</span>
        </div>
      </div>
    </div>
  )
}

function CapabilityCard({ icon: Icon, title, description, tone }) {
  const tones = {
    cyan: 'border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-300',
    violet: 'border-violet-400/20 bg-violet-400/[0.06] text-violet-300',
    emerald: 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-300',
  }

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-800/90 bg-slate-900/55 p-3.5">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${tones[tone]}`}>
        <Icon size={17} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-slate-200">{title}</p>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">{description}</p>
      </div>
    </div>
  )
}

export default function AIResearchPage() {
  const [messages, setMessages] = useState([WELCOME_MESSAGE])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [requestCount, setRequestCount] = useState(0)
  const conversationEndRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [messages, loading])

  async function handleAsk(rawQuestion) {
    const question = rawQuestion.trim()

    if (!question || loading || question.length > 2000) return

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
    }

    setMessages((previous) => [...previous, userMessage])
    setDraft('')

    const quickReply = getQuickReply(question)

    if (quickReply) {
      setMessages((previous) => [
        ...previous,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: quickReply,
          local: true,
        },
      ])
      setRequestCount((previous) => previous + 1)
      return
    }

    setLoading(true)

    try {
      const response = await askResearchQuestion(
        question,
        RETRIEVAL_COUNT,
      )

      setMessages((previous) => [
        ...previous,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: cleanAnswerForDisplay(response.answer),
          error: false,
        },
      ])
      setRequestCount((previous) => previous + 1)
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: getApiErrorMessage(error),
          error: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    handleAsk(draft)
  }

  function handleComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      handleAsk(draft)
    }
  }

  function handleClearChat() {
    if (loading) return
    setMessages([WELCOME_MESSAGE])
    setDraft('')
    setRequestCount(0)
    textareaRef.current?.focus()
  }

  function applySuggestion(question) {
    if (loading) return
    setDraft(question)
    textareaRef.current?.focus()
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 sm:space-y-8">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div className="min-w-0">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-violet-300">
            <Sparkles size={13} /> AI market intelligence
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Research Assistant
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
            Explore video game sales, platforms, genres, publishers, and market trends through a conversational research workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClearChat}
          disabled={loading}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-violet-400/40 hover:bg-violet-400/10 hover:text-violet-200 disabled:cursor-not-allowed disabled:opacity-45 xl:self-auto"
        >
          <RotateCcw size={14} />
          New conversation
        </button>
      </section>

      {/* Capability overview */}
      <section className="grid gap-3 sm:grid-cols-3">
        <CapabilityCard
          icon={Database}
          title="Dataset analysis"
          description="Rankings from the complete games dataset"
          tone="cyan"
        />
        <CapabilityCard
          icon={BrainCircuit}
          title="Industry knowledge"
          description="Context from the GameScope knowledge base"
          tone="violet"
        />
        <CapabilityCard
          icon={WandSparkles}
          title="Natural conversation"
          description="Ask follow-up questions in plain language"
          tone="emerald"
        />
      </section>

      {/* Conversation workspace */}
      <section className="overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1424] shadow-[0_18px_55px_rgba(0,0,0,0.22)]">
        {/* Conversation header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-gradient-to-r from-[#13243a] via-[#101c30] to-[#17172f] px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200 shadow-inner">
              <Bot size={22} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white sm:text-base">GameScope Intelligence</p>
              <p className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-35" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                Ready to research
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-950/40 px-3 py-2">
            <MessageSquareText size={14} className="text-violet-300" />
            <span className="text-xs font-semibold tabular-nums text-slate-300">
              {requestCount} {requestCount === 1 ? 'question' : 'questions'} answered
            </span>
          </div>
        </header>

        {/* Messages */}
        <div
          aria-live="polite"
          aria-label="Conversation"
          className="flex min-h-[380px] max-h-[min(65vh,720px)] flex-col gap-6 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_top_left,rgba(34,211,238,0.045),transparent_38%),#0b1424] px-4 py-6 sm:min-h-[460px] sm:gap-7 sm:px-7 sm:py-8"
        >
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {loading && <LoadingMessage />}
          <div ref={conversationEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-slate-800 bg-[#0e192b] p-4 sm:p-6">
          <div className="mb-4">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Try asking
              </p>
              <span className="text-[10px] text-slate-600">Select a prompt to start</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTED_QUESTIONS.map((question, index) => (
                <button
                  key={question}
                  type="button"
                  disabled={loading}
                  onClick={() => applySuggestion(question)}
                  className={`flex min-h-11 w-full items-center rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium leading-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-45 ${index % 2 === 0
                      ? 'border-cyan-400/20 bg-cyan-400/[0.06] text-cyan-100 hover:border-cyan-300/45 hover:bg-cyan-400/10 hover:shadow-cyan-950/20'
                      : 'border-violet-400/20 bg-violet-400/[0.06] text-violet-100 hover:border-violet-300/45 hover:bg-violet-400/10 hover:shadow-violet-950/20'
                    }`}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-700 bg-[#080f1c] p-3 transition focus-within:border-cyan-400/50 focus-within:shadow-[0_0_0_3px_rgba(34,211,238,0.07)] sm:p-4">
            <label htmlFor="gamescope-research-input" className="sr-only">
              Ask GameScope a research question
            </label>
            <textarea
              ref={textareaRef}
              id="gamescope-research-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Message GameScope Intelligence…"
              rows={2}
              maxLength={2000}
              disabled={loading}
              className="max-h-40 min-h-[58px] w-full resize-y bg-transparent px-1 py-1 text-sm leading-6 text-slate-100 outline-none placeholder:text-slate-600 disabled:opacity-50"
            />

            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2 text-[10px] text-slate-500">
                <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1">Enter to send</span>
                <span className="hidden sm:inline">Shift + Enter for a new line</span>
                <span className="tabular-nums">{draft.length}/2000</span>
              </div>

              <button
                type="submit"
                disabled={loading || !draft.trim()}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-950/25 transition hover:-translate-y-0.5 hover:from-cyan-300 hover:to-blue-400 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {loading ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <ArrowUp size={16} strokeWidth={2.5} />
                )}
                {loading ? 'Thinking' : 'Send message'}
              </button>
            </div>
          </form>
          <p className="mt-3 text-center text-[10px] leading-5 text-slate-600">
            GameScope uses dataset analysis for quantitative rankings and its knowledge base for broader research.
          </p>
        </div>
      </section>
    </div>
  )
}
