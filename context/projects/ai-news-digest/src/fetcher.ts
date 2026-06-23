import Parser from 'rss-parser'
import type { Article, FeedSource } from './types.js'

const parser = new Parser({
  customFields: {
    item: ['description', 'summary', 'content'],
  },
})

async function fetchFeed(source: FeedSource): Promise<Article[]> {
  const feed = await parser.parseURL(source.url)

  return feed.items
    .map((item) => {
      const description =
        item.description || item.summary || item.content || ''

      const rawContent = description.replace(/<[^>]+>/g, '').trim()

      return {
        title: item.title || '无标题',
        link: item.link || item.guid || '',
        pubDate: item.pubDate ? new Date(item.pubDate) : new Date(),
        source: source.name,
        summary: rawContent.slice(0, 100) + (rawContent.length > 100 ? '...' : ''),
      }
    })
    .filter((article) => article.link && article.title !== '无标题')
}

export async function fetchAllFeeds(sources: FeedSource[]): Promise<Article[]> {
  const results = await Promise.all(sources.map((source) => fetchFeed(source)))
  return results.flat()
}

export { fetchFeed }