import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import { subDays } from 'date-fns'
import { format } from 'date-fns'
import cron from 'node-cron'
import { fetchAllFeeds } from './fetcher.js'
import { generateMarkdown } from './formatter.js'
import { FEED_SOURCES } from './types.js'
import { summarizeArticles } from './summarizer.js'
import { sendToFeishu } from './notifier.js'

const FEISHU_CHAT_ID = process.env.FEISHU_CHAT_ID || 'oc_453c7c60fa538be3239a6daaed6cd154'

async function main() {
  console.log('开始抓取 AI 新闻...')

  const allArticles = await fetchAllFeeds(FEED_SOURCES)
  console.log(`共抓取 ${allArticles.length} 篇文章，开始生成 AI 摘要...`)

  const summarized = await summarizeArticles(allArticles)

  const cutoff = subDays(new Date(), 1)
  const filtered = summarized.filter((article) => article.pubDate >= cutoff)

  const unique = filtered.filter(
    (article, index, self) =>
      self.findIndex((a) => a.link === article.link) === index,
  )

  console.log(`过滤后最近24小时文章: ${filtered.length} 篇，去重后: ${unique.length} 篇`)

  const sorted = unique.sort(
    (a, b) => b.pubDate.getTime() - a.pubDate.getTime(),
  )

  const markdown = generateMarkdown(sorted)

  const outputDir = join(process.cwd(), 'output')
  mkdirSync(outputDir, { recursive: true })

  const dateStr = format(new Date(), 'yyyy-MM-dd')
  const outputPath = join(outputDir, `ai-news-${dateStr}.md`)

  writeFileSync(outputPath, markdown, 'utf-8')

  console.log(`日报已生成: ${outputPath}`)
  console.log('正在发送飞书通知...')
  await sendToFeishu(FEISHU_CHAT_ID, markdown)
  console.log('完成！')
}

const isCronMode = process.argv.includes('--cron')

if (isCronMode) {
  cron.schedule('0 8 * * *', main, {
    timezone: 'Asia/Shanghai',
  })
  console.log('定时任务已启动，每天早上 8:00 (北京时间) 运行')
} else {
  main().catch(console.error)
}