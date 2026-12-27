import { Fragment } from 'react'

function normalizeMarkdown(value) {
  return String(value ?? '')
    .replace(/\\([*_~`])/g, '$1')
    .replace(/\r\n?/g, '\n')
}

const INLINE_TOKEN =
  /(\*\*.+?\*\*|__.+?__|~~.+?~~|`[^`]+`|\*[^*\n]+?\*|_[^_\n]+?_)/g

function renderInline(value, keyPrefix = 'inline') {
  const parts = value.split(INLINE_TOKEN).filter((part) => part !== '')

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`

    if (
      (part.startsWith('**') && part.endsWith('**')) ||
      (part.startsWith('__') && part.endsWith('__'))
    ) {
      return (
        <strong key={key} className="font-semibold text-white">
          {renderInline(part.slice(2, -2), key)}
        </strong>
      )
    }

    if (part.startsWith('~~') && part.endsWith('~~')) {
      return (
        <del key={key} className="text-slate-400">
          {renderInline(part.slice(2, -2), key)}
        </del>
      )
    }

    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={key}
          className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-[0.9em] text-cyan-300"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    if (
      (part.startsWith('*') && part.endsWith('*')) ||
      (part.startsWith('_') && part.endsWith('_'))
    ) {
      return (
        <em key={key} className="italic text-slate-100">
          {renderInline(part.slice(1, -1), key)}
        </em>
      )
    }

    return <Fragment key={key}>{part}</Fragment>
  })
}

function isTableSeparator(line) {
  return (
    /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
  )
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isBlockStart(lines, index) {
  const line = lines[index] ?? ''

  return (
    /^```/.test(line) ||
    /^#{1,6}\s/.test(line) ||
    /^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line) ||
    /^\s*>/.test(line) ||
    /^\s*[-*+]\s+/.test(line) ||
    /^\s*\d+[.)]\s+/.test(line) ||
    (line.includes('|') && isTableSeparator(lines[index + 1] ?? ''))
  )
}

export default function MarkdownContent({ content }) {
  const normalized = normalizeMarkdown(content)
  const lines = normalized.split('\n')
  const blocks = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]

    if (!line.trim()) {
      index += 1
      continue
    }

    if (/^```/.test(line)) {
      const language = line.slice(3).trim()
      index += 1
      const codeLines = []

      while (index < lines.length && !/^```/.test(lines[index])) {
        codeLines.push(lines[index])
        index += 1
      }

      if (index < lines.length) index += 1

      blocks.push(
        <pre
          key={`code-${blocks.length}`}
          className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs leading-6 text-cyan-100"
        >
          {language && (
            <span className="mb-2 block text-[10px] uppercase tracking-wide text-slate-500">
              {language}
            </span>
          )}
          <code>{codeLines.join('\n')}</code>
        </pre>,
      )
      continue
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const headingClass =
        level === 1
          ? 'text-xl font-bold text-white'
          : level === 2
            ? 'text-lg font-bold text-white'
            : 'text-base font-semibold text-slate-100'

      const HeadingTag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
      blocks.push(
        <HeadingTag
          key={`heading-${blocks.length}`}
          className={headingClass}
        >
          {renderInline(headingMatch[2], `heading-${blocks.length}`)}
        </HeadingTag>,
      )
      index += 1
      continue
    }

    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push(
        <hr
          key={`rule-${blocks.length}`}
          className="border-slate-700"
        />,
      )
      index += 1
      continue
    }

    if (
      line.includes('|') &&
      index + 1 < lines.length &&
      isTableSeparator(lines[index + 1])
    ) {
      const headers = splitTableRow(line)
      index += 2
      const rows = []

      while (index < lines.length && lines[index].includes('|')) {
        rows.push(splitTableRow(lines[index]))
        index += 1
      }

      blocks.push(
        <div
          key={`table-${blocks.length}`}
          className="overflow-x-auto rounded-lg border border-slate-700"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-950 text-slate-200">
              <tr>
                {headers.map((cell, cellIndex) => (
                  <th
                    key={`head-${cellIndex}`}
                    className="border-b border-slate-700 px-3 py-2 font-semibold"
                  >
                    {renderInline(cell, `table-head-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr
                  key={`row-${rowIndex}`}
                  className="odd:bg-slate-900/70 even:bg-slate-950/60"
                >
                  {headers.map((_, cellIndex) => (
                    <td
                      key={`cell-${rowIndex}-${cellIndex}`}
                      className="border-t border-slate-800 px-3 py-2 align-top text-slate-300"
                    >
                      {renderInline(row[cellIndex] ?? '', `table-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    if (/^\s*>/.test(line)) {
      const quoteLines = []
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ''))
        index += 1
      }

      blocks.push(
        <blockquote
          key={`quote-${blocks.length}`}
          className="border-l-2 border-cyan-500/60 pl-3 text-slate-300"
        >
          {quoteLines.map((quoteLine, quoteIndex) => (
            <p key={`quote-line-${quoteIndex}`}>
              {renderInline(quoteLine, `quote-${quoteIndex}`)}
            </p>
          ))}
        </blockquote>,
      )
      continue
    }

    const unordered = line.match(/^\s*[-*+]\s+/)
    const ordered = line.match(/^\s*(\d+)[.)]\s+/)
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered)
      const items = []
      const itemPattern = isOrdered
        ? /^\s*\d+[.)]\s+/
        : /^\s*[-*+]\s+/

      while (
        index < lines.length &&
        itemPattern.test(lines[index])
      ) {
        items.push(lines[index].replace(itemPattern, ''))
        index += 1
      }

      const ListTag = isOrdered ? 'ol' : 'ul'
      blocks.push(
        <ListTag
          key={`list-${blocks.length}`}
          className={`space-y-1.5 pl-5 text-sm leading-6 text-slate-300 ${
            isOrdered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {items.map((item, itemIndex) => (
            <li key={`item-${itemIndex}`}>
              {renderInline(item, `list-${blocks.length}-${itemIndex}`)}
            </li>
          ))}
        </ListTag>,
      )
      continue
    }

    const paragraphLines = []
    while (
      index < lines.length &&
      lines[index].trim() &&
      !isBlockStart(lines, index)
    ) {
      paragraphLines.push(lines[index].trim())
      index += 1
    }

    // Defensive progress in case a future block type is introduced.
    if (paragraphLines.length === 0) {
      paragraphLines.push(lines[index])
      index += 1
    }

    blocks.push(
      <p
        key={`paragraph-${blocks.length}`}
        className="text-sm leading-7 text-slate-200"
      >
        {renderInline(paragraphLines.join(' '), `paragraph-${blocks.length}`)}
      </p>,
    )
  }

  return <div className="space-y-3 break-words">{blocks}</div>
}
