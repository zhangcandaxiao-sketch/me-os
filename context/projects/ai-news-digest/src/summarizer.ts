import type { Article } from './types.js'

const API_KEY = process.env.MINIMAX_API_KEY_49 || process.env.MINIMAX_API_KEY_29
const BASE_URL = 'https://api.minimaxi.com/v1'
const MODEL = 'MiniMax-M2.7'

async function generateSummary(title: string, description: string): Promise<string> {
  const stripped = description.replace(/<[^>]+>/g, '').trim()

  if (isUrlOnlyDescription(stripped)) {
    return '点击链接查看内容'
  }

  if (!API_KEY) {
    return fallbackSummary(description)
  }

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
                   {
            role: 'system',
            content: '你是文章摘要助手。你必须直接输出一句中文摘要（50字以内），不能输出思考过程、解释或思考标签。只输出一句简短摘要。',
          },
          {
            role: 'user',
            content: `标题：${title}\n摘要：${stripped.slice(0, 300)}`,
          },
        ],
        max_tokens: 100,
        temperature: 0.3,
      }),
    })

    if (!response.ok) {
      console.warn(`MiniMax API 请求失败: ${response.status}`)
      return fallbackSummary(description)
    }

    const data = await response.json() as { choices?: { message?: { content?: string } }[] }
    let summary = data.choices?.[0]?.message?.content?.trim() || ''
    summary = summary.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
    return summary || fallbackSummary(description)
  } catch (err) {
    console.warn(`MiniMax API 调用异常: ${err}`)
    return fallbackSummary(description)
  }
}

function isUrlOnlyDescription(description: string): boolean {
  const stripped = description.replace(/<[^>]+>/g, '').trim()
  return stripped.startsWith('Article URL:') && stripped.length < 200
}

function fallbackSummary(description: string): string {
  const text = description.replace(/<[^>]+>/g, '').trim()
  if (isUrlOnlyDescription(text)) {
    return '点击链接查看内容'
  }
  return text.slice(0, 100) + (text.length > 100 ? '...' : '')
}

export async function summarizeArticles(articles: Article[]): Promise<Article[]> {
  const results = await Promise.all(
    articles.map(async (article) => {
      const summary = await generateSummary(article.title, article.summary)
      return { ...article, summary }
    }),
  )
  return results
}