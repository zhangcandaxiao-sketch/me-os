const METABOT_API_SECRET = process.env.METABOT_API_SECRET || 'ad1b652e10594a42476b8c8f36abfb439630e86527507f9c8046b8d81494b872'
const METABOT_URL = 'http://localhost:9100/api/talk'

export async function sendToFeishu(
  chatId: string,
  content: string,
): Promise<void> {
  const response = await fetch(METABOT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${METABOT_API_SECRET}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      botName: '飞书机器人',
      chatId: chatId,
      prompt: content,
      sendCards: true,
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`飞书消息发送失败: ${response.status} - ${text}`)
  }

  console.log('飞书消息已发送')
}