import { useState } from 'react'
import MarkdownContent from '../components/MarkdownContent.jsx'

import {
  Bot,
  FileText,
  LoaderCircle,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
  UserRound,
} from 'lucide-react'

import {
  askResearchQuestion,
  getApiErrorMessage,
} from '../services/api.js'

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
    'Hello! I am the GameScope AI Market Research Assistant. Ask me questions about video game sales, genres, platforms, publishers, or market trends. Quantitative rankings are calculated from the full cleaned dataset; broader research questions use the GameScope knowledge base. Answers include supporting evidence.',
  sources: [],
}

function SourceCard({ source }) {
  return (
    <details className="group rounded-xl border border-slate-800 bg-slate-950/70">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <FileText
            size={15}
            className="shrink-0 text-cyan-400"
          />

          <span className="text-xs font-semibold text-cyan-300">
            [{source.citation_id}]
          </span>

          <span className="truncate text-xs text-slate-400">
            {source.source_file}
          </span>
        </div>

        <span className="shrink-0 text-xs text-slate-500 group-open:text-cyan-400">
          View excerpt
        </span>
      </summary>

      <div className="border-t border-slate-800 px-4 py-3">
        <p className="whitespace-pre-wrap text-xs leading-6 text-slate-400">
          {source.excerpt}
        </p>

        <p className="mt-3 break-all text-[10px] text-slate-600">
          Source reference: {source.source_reference}
        </p>
      </div>
    </details>
  )
}

function MessageBubble({ message }) {
  const isUser = message.role === 'user'

  return (
    <article
      className={`flex gap-3 ${
        isUser ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isUser
            ? 'bg-indigo-500/10 text-indigo-400'
            : 'border border-cyan-500/20 bg-cyan-500/10 text-cyan-400'
        }`}
      >
        {isUser ? (
          <UserRound size={18} />
        ) : (
          <Bot size={19} />
        )}
      </div>

      <div
        className={`min-w-0 max-w-[88%] space-y-3 ${
          isUser ? 'items-end text-right' : 'items-start'
        }`}
      >
        <div
          className={`inline-block rounded-2xl px-4 py-3 text-left ${
            isUser
              ? 'rounded-tr-sm bg-cyan-500 text-slate-950'
              : message.error
                ? 'rounded-tl-sm border border-red-500/20 bg-red-500/5 text-red-200'
                : 'rounded-tl-sm border border-slate-800 bg-slate-900 text-slate-200'
          }`}
        >
          <MarkdownContent content={message.content} />
        </div>

        {!isUser && (
          <>
            {message.sources?.length > 0 && (
              <div className="w-full space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Supporting evidence
                  </p>

                  <span className="text-[11px] text-slate-600">
                    {message.sources.length} source{message.sources.length === 1 ? '' : 's'}
                  </span>
                </div>

                {message.sources.map((source, index) => (
                  <SourceCard
                    key={`${source.citation_id}-${source.source_id}-${index}`}
                    source={source}
                  />
                ))}
              </div>
            )}

            {(message.model || message.retrievedDocuments !== undefined || message.answerMethod === 'analytics') && (
              <div className="flex flex-wrap gap-2 text-[10px] text-slate-600">
                {message.answerMethod === 'analytics' ? (
                  <span className="rounded-full border border-cyan-500/20 px-2 py-1 text-cyan-300">
                    Answer method: full-dataset analytics
                  </span>
                ) : (
                  <>
                    {message.model && (
                      <span className="rounded-full border border-slate-800 px-2 py-1">
                        Model: {message.model}
                      </span>
                    )}

                    {message.retrievedDocuments !== undefined && (
                      <span className="rounded-full border border-slate-800 px-2 py-1">
                        Documents retrieved: {message.retrievedDocuments}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function LoadingMessage() {
  return (
    <div className="flex items-center gap-3 pl-1">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
        <Bot size={19} />
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
        <LoaderCircle
          size={16}
          className="animate-spin text-cyan-400"
        />

        <span className="text-xs text-slate-400">
          Analyzing the question and preparing an evidence-backed answer...
        </span>
      </div>
    </div>
  )
}

export default function AIResearchPage() {
  const [messages, setMessages] = useState([
    WELCOME_MESSAGE,
  ])

  const [draft, setDraft] = useState('')

  const [retrievalK, setRetrievalK] = useState('5')

  const [loading, setLoading] = useState(false)

  const [requestCount, setRequestCount] = useState(0)

  async function handleAsk(rawQuestion) {
    const question = rawQuestion.trim()

    if (!question || loading || question.length > 2000) {
      return
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
    }

    setMessages((previous) => [
      ...previous,
      userMessage,
    ])

    setDraft('')
    setLoading(true)

    try {
      const response = await askResearchQuestion(
        question,
        Number(retrievalK),
      )

      setMessages((previous) => [
        ...previous,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.answer,
          sources: response.sources || [],
          citationIds: response.citation_ids || [],
          retrievedDocuments: response.retrieved_documents,
          model: response.model,
          answerMethod: response.answer_method || 'rag',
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
          sources: [],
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

  function handleClearChat() {
    if (loading) return

    setMessages([WELCOME_MESSAGE])
    setDraft('')
    setRequestCount(0)
  }

  function applySuggestion(question) {
    if (loading) return

    setDraft(question)
  }

  return (
    <div className="space-y-7">

      {/* Page header */}

      <section>
        <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
          <Sparkles size={15} />
          Retrieval-augmented intelligence
        </p>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              AI Research Assistant
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400 sm:text-base">
              Ask questions about the video game industry and
              explore evidence-backed insights using the GameScope
              knowledge base. Quantitative category rankings are calculated
              directly from the full cleaned dataset.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClearChat}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
          >
            <RotateCcw size={15} />
            New conversation
          </button>
        </div>
      </section>

      {/* RAG information */}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: 'Knowledge retrieval',
            description: 'FAISS vector database',
          },
          {
            title: 'Text embeddings',
            description: 'Sentence Transformers',
          },
          {
            title: 'Language model',
            description: 'Groq-powered responses',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
          >
            <div className="flex items-center gap-2 text-cyan-400">
              <MessageSquareText size={16} />

              <span className="text-xs font-semibold text-slate-200">
                {item.title}
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              {item.description}
            </p>
          </div>
        ))}
      </section>

      {/* Chat panel */}

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">

        {/* Chat header */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/60 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-400">
              <Bot size={22} />
            </div>

            <div>
              <p className="text-sm font-semibold text-white">
                GameScope Intelligence
              </p>

              <p className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Research assistant interface
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500">
            Questions answered: {requestCount}
          </div>
        </div>

        {/* Message history */}

        <div
          aria-live="polite"
          aria-label="Conversation"
          className="min-h-[430px] max-h-[680px] space-y-7 overflow-y-auto p-5 sm:p-7"
        >
          {messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
            />
          ))}

          {loading && <LoadingMessage />}
        </div>

        {/* Question input */}

        <div className="border-t border-slate-800 bg-slate-900/40 p-4 sm:p-6">

          {/* Suggested questions */}

          <div className="mb-5">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Suggested research questions
            </p>

            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={loading}
                  onClick={() => applySuggestion(question)}
                  className="rounded-full border border-slate-700 bg-slate-950 px-3 py-2 text-left text-[11px] text-slate-400 transition hover:border-cyan-500/40 hover:text-cyan-300 disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-3"
          >
            <div className="rounded-xl border border-slate-700 bg-slate-950 p-3 transition focus-within:border-cyan-500/60">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask a question about video game market intelligence..."
                rows={3}
                maxLength={2000}
                disabled={loading}
                aria-label="Ask a research question"
                className="w-full resize-y bg-transparent text-sm leading-6 text-white outline-none placeholder:text-slate-600 disabled:opacity-50"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="retrieval-count"
                    className="text-xs text-slate-500"
                  >
                    Sources to retrieve
                  </label>

                  <select
                    id="retrieval-count"
                    value={retrievalK}
                    onChange={(event) => setRetrievalK(event.target.value)}
                    disabled={loading}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-cyan-500"
                  >
                    {[3, 5, 8, 10, 15, 20].map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>

                  <span className="text-[10px] text-slate-600">
                    {draft.length}/2000
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={loading || !draft.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? (
                    <>
                      <LoaderCircle
                        size={15}
                        className="animate-spin"
                      />
                      Researching
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      Ask GameScope
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="text-center text-[10px] leading-5 text-slate-600">
              Broader research questions use retrieved project knowledge;
              dataset-wide sales rankings use direct CSV aggregation.
              Review the citations to inspect the supporting evidence.
            </p>
          </form>
        </div>
      </section>
    </div>
  )
}