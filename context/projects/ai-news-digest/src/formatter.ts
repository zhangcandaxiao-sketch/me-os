import { format } from 'date-fns'
import type { Article } from './types.js'

function formatDate(date: Date): string {
  return format(date, 'yyyy-MM-dd HH:mm')
}

function truncateSummary(text: string, maxLen: number = 100): string {
  if (text.length <= maxLen) return text
  return text.slice(0, maxLen) + '...'
}

export function generateMarkdown(articles: Article[]): string {
  const now = new Date()
  const dateStr = format(now, 'yyyy-MM-dd')
  const timeStr = format(now, 'yyyy-MM-dd HH:mm:ss')

  const sources = [...new Set(articles.map((a) => a.source))]
  const totalCount = articles.length
  const sourceCount = sources.length

  const grouped = sources.reduce(
    (acc, source) => {
      acc[source] = articles.filter((a) => a.source === source)
      return acc
    },
    {} as Record<string, Article[]>,
  )

  const lines: string[] = [
    `# AI News Daily — ${dateStr}`,
    '',
    `> 共收录 **${totalCount}** 篇文章，来自 **${sourceCount}** 个源`,
    '',
  ]

  for (const source of sources) {
    const items = grouped[source]
    lines.push(`## ${source}`, '')
    for (const article of items) {
      lines.push(
        `- [${article.title}](${article.link}) — ${formatDate(article.pubDate)}`,
        `  摘要：${truncateSummary(article.summary, 100)}`,
        '',
      )
    }
  }

  lines.push('---', `Generated at ${timeStr}`)

  return lines.join('\n')
}