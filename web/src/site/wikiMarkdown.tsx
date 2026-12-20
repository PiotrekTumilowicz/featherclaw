import type { ReactNode } from 'react'

function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let i = 0
  for (const match of text.matchAll(re)) {
    const at = match.index ?? 0
    if (at > last) nodes.push(text.slice(last, at))
    const token = match[0]
    if (token.startsWith('`')) {
      nodes.push(<code key={`${key}-c${i}`}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={`${key}-b${i}`}>{token.slice(2, -2)}</strong>)
    } else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link) {
        const rawHref = link[2]
        const href =
          rawHref === 'pas-snow-instrukcja.md'
            ? '/wiki?doc=pas-snow'
            : rawHref === 'przekazanie-dla-agenta.md'
              ? '/wiki?doc=handoff'
              : rawHref === 'wiki.md'
                ? '/wiki'
                : rawHref
        const external = href.startsWith('http')
        nodes.push(
          <a
            key={`${key}-a${i}`}
            href={href}
            {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
          >
            {link[1]}
          </a>,
        )
      }
    }
    last = at + token.length
    i += 1
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

export function wikiHeadingId(text: string, index: number): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  return `wiki-${index}-${slug || 'sekcja'}`
}

export function wikiHeadings(markdown: string): { id: string; text: string; level: number }[] {
  const out: { id: string; text: string; level: number }[] = []
  let index = 0
  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const heading = line.match(/^(#{1,3}) (.+)$/)
    if (!heading) continue
    out.push({
      id: wikiHeadingId(heading[2], index),
      text: heading[2],
      level: heading[1].length,
    })
    index += 1
  }
  return out
}

export function renderWikiMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const out: ReactNode[] = []
  let i = 0
  let block = 0
  let headingIndex = 0

  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '') {
      i += 1
      continue
    }
    if (line.trim() === '---') {
      out.push(<hr key={`hr-${block++}`} />)
      i += 1
      continue
    }
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim()
      const body: string[] = []
      i += 1
      while (i < lines.length && !lines[i].startsWith('```')) {
        body.push(lines[i])
        i += 1
      }
      i += 1
      out.push(
        <pre key={`pre-${block++}`} className="site-wiki-pre">
          {lang ? <span className="site-wiki-lang">{lang}</span> : null}
          <code>{body.join('\n')}</code>
        </pre>,
      )
      continue
    }
    const heading = line.match(/^(#{1,3}) (.+)$/)
    if (heading) {
      const level = heading[1].length
      const Tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
      out.push(
        <Tag key={`h-${block++}`} id={wikiHeadingId(heading[2], headingIndex)}>
          {inline(heading[2], `h${block}`)}
        </Tag>,
      )
      headingIndex += 1
      i += 1
      continue
    }
    if (line.trim().startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitRow(lines[i])
        const divider = cells.every((cell) => /^:?-+:?$/.test(cell))
        if (!divider) rows.push(cells)
        i += 1
      }
      const [head, ...body] = rows
      out.push(
        <div key={`tbl-${block++}`} className="site-wiki-table-wrap">
          <table className="site-wiki-table">
            {head ? (
              <thead>
                <tr>
                  {head.map((cell, idx) => (
                    <th key={idx}>{inline(cell, `th${block}-${idx}`)}</th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {body.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>{inline(cell, `td${block}-${r}-${c}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^\s*[-*] /.test(line) || /^\s*\d+\. /.test(line)) {
      const ordered = /^\s*\d+\. /.test(line)
      const items: string[] = []
      while (
        i < lines.length &&
        (ordered ? /^\s*\d+\. /.test(lines[i]) : /^\s*[-*] /.test(lines[i]))
      ) {
        items.push(lines[i].replace(/^\s*(?:[-*]|\d+\.)\s+/, ''))
        i += 1
      }
      const List = ordered ? 'ol' : 'ul'
      out.push(
        <List key={`list-${block++}`}>
          {items.map((item, idx) => (
            <li key={idx}>{inline(item, `li${block}-${idx}`)}</li>
          ))}
        </List>,
      )
      continue
    }
    const para: string[] = [line]
    i += 1
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('```') &&
      lines[i].trim() !== '---' &&
      !lines[i].trim().startsWith('|') &&
      !/^\s*[-*] /.test(lines[i]) &&
      !/^\s*\d+\. /.test(lines[i])
    ) {
      para.push(lines[i])
      i += 1
    }
    out.push(
      <p key={`p-${block++}`}>{inline(para.join(' '), `p${block}`)}</p>,
    )
  }
  return out
}
