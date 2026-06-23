/**
 * lib/prompts.js
 * 集中管理所有 LLM prompt 模板。
 */

module.exports = {
  /**
   * Step 2 主题分类 prompt
   * 输入：清洗后的 daily 内容
   * 输出：JSON 数组，每个元素是一条主题片段
   */
  toPifyPrompt(dateStr, cleanedContent) {
    return `你是 Clawdia（张业灿的个人 AI 助理）的记忆分类器。从当天的对话/笔记中提取关键信息点，按主题分类。

输入是 ${dateStr} 当日的清洗后内容：

\`\`\`
${cleanedContent}
\`\`\`

输出严格的 JSON（不要前言、不要解释、不要 Markdown 代码块）：

{
  "topics": [
    {
      "id": "主题-slug-英文小写-连字符",
      "type": "preference|capability|project|methodology|fact",
      "headline": "一句话总结（动词短语）",
      "content": "该主题的详细描述（2-4 句）",
      "confidence": "high|medium|low",
      "evidence": "原文引用（< 30 字）"
    }
  ],
  "open_questions": [
    {
      "id": "open-{date}-n",
      "question": "需要确认的问题",
      "context": "问题背景"
    }
  ]
}

硬规则：
- 主题分类最多 6 类：preference（用户偏好）、capability（能力/工具）、project（项目）、methodology（方法论）、fact（事实）、open-question（待确认）
- 没有信息则对应数组为空 []
- confidence 标 high 当用户明确表达；medium 当从对话推断；low 当猜测
- id 必须是稳定的主题标识符，跨日保持一致（如 clippings-path）
- 重复信息（同一主题在不同段重复出现）合并为一条`;
  },

  /**
   * Step 3 冲突检测 prompt
   * 输入：新信息片段 + 候选主题段
   * 输出：JSON，每个候选的关系/严重度/建议动作
   */
  conflictPrompt(dateStr, newFragment, candidateThemes) {
    const candidatesText = candidateThemes
      .map(
        (c, i) => `候选 ${i + 1} (id: ${c.id}):
"""
${c.rawMarkdown}
"""`
      )
      .join('\n\n');

    return `你是 Clawdia 的记忆管家。给你 (A) 一条新信息片段和 (B) N 个候选主题段，请输出严格 JSON（不要前言、不要解释）：

{
  "candidates": [
    {
      "candidate_id": "${candidateThemes[0]?.id || 'unknown'}",
      "relation": "update|reinforce|contradict|unrelated",
      "severity": "high|medium|low|none",
      "reason": "<= 30 字解释",
      "suggested_action": "supersede|immediate-fix|mark-pending-verify|ignore"
    }
  ]
}

新信息（${dateStr}）：
"""
${newFragment}
"""

候选主题段（已有长期记忆）：

${candidatesText}

判定规则：
- update：新信息是事实更新（如路径变更、版本升级）→ severity 通常 high
- reinforce：新信息与旧内容一致，强化了 → severity = none
- contradict：新信息与旧内容直接矛盾 → severity 通常 high
- unrelated：新信息与候选无关 → severity = none

action 选择：
- update + 事实错误 → "supersede" 或 "immediate-fix"（如果错误明显）
- update + 观点变更 → "supersede"
- contradict → "supersede"
- reinforce → 留空或不输出
- unrelated → 留空或不输出

硬规则：
- 候选数组顺序必须与上面的"候选 N"顺序一致
- severity=low 时 action 应该是 "ignore"
- 不要过度敏感：未变化不算 contradict
- relation 必须是四选一（update/reinforce/contradict/unrelated）`;
  },

  /**
   * Step 4 关联与进化 prompt
   * 输入：分类后的主题 + 冲突检测结果
   * 输出：每个主题的处理动作 + 新版本/补丁/supersede 详情
   */
  mergePrompt(dateStr, topicsJson, conflictsJson, existingThemeList) {
    const existingText =
      existingThemeList.length > 0
        ? existingThemeList
            .map(
              (t) =>
                `- id="${t.id}" (status=${t.status}, v${t.version}, type=${t.type}): ${t.headline}`
            )
            .join('\n')
        : '（暂无主题）';

    return `你是 Clawdia 的记忆管家。处理 ${dateStr} 的新主题，决定每个主题的动作（create/update/supersede/mark-pending-verify/ignore）。

⚠️ **关键判定**：
- 对每个 candidate_id，先去"现有主题列表"按 id 精确匹配（区分大小写）
- 如果 id 完全匹配（含 candidate_id === existing.id），action 必须是 update / supersede / mark-pending-verify 之一，**绝不能是 create**
- 如果 id 不匹配但 type 相同且主题高度相似（如 clippings-path 与新 candidate 同义），仍按 create 处理
- 严禁版本倒退（new_version 必须 >= 旧 version+1）

输入 A — 当日新主题（candidate_id 列表）：
${topicsJson.topics.map((t) => `- ${t.id} (type=${t.type}): ${t.headline}`).join('\n')}

输入 B — 现有主题列表（id 必须精确匹配）：
${existingText}

输入 C — 冲突检测结果：
${JSON.stringify(conflictsJson, null, 2)}

输出严格的 JSON（不要前言、不要解释）：

{
  "decisions": [
    {
      "candidate_id": "主题 id",
      "action": "create|update|supersede|mark-pending-verify|ignore",
      "existing_id": "<如果是 update/supersede，填现有主题 id（与 candidate_id 相同的那个）；否则 null>",
      "new_version": 2,
      "headline": "新主题标题",
      "content": "主题完整内容（2-4 句）",
      "change_reason": "本次变更原因",
      "confidence": "high|medium|low"
    }
  ]
}

判定规则：
- create：candidate_id 不在现有列表中
- update：candidate_id 在现有列表中，新信息是事实补充
- supersede：candidate_id 在现有列表中，新信息是观点/路径/版本等重大变更
- mark-pending-verify：candidate_id 在现有列表中但含义模糊
- ignore：信息已包含在现有主题中

硬规则：
- 每个 candidate_id 必须出现在 decisions 数组中
- 现有列表精确匹配时：action ∈ {update, supersede, mark-pending-verify, ignore}，existing_id = candidate_id
- supersede 时 new_version = 旧 version + 1
- content 必须是新版本完整内容`;
  },

  /**
   * 兜底 prompt（4 段总结，所有 LLM 失败时使用）
   * 这是原 night-dreaming.js 的 prompt，保留作 fallback
   */
  fallbackSummarizePrompt(dateStr, dailyContent) {
    return `你是 Clawdia（张业灿的个人 AI 助理）的"做梦"阶段任务：把当天零散对话提炼成简洁、主题化的长期记忆条目，让未来的我越来越懂他。

输入是 memory/daily/${dateStr}.md 的完整内容（含 Q&A 对话和手动笔记，50-300 行）：

\`\`\`
${dailyContent}
\`\`\`

严格按以下 Markdown 输出（不要前言、不要解释）：

## ${dateStr} 更新

### 今日完成
- （3-5 条动词短语，聚焦"做了什么、达成什么"。不要 Q&A 流水账）

### 新增能力
- （当天引入/启用/配置的新 MCP、Skill、CLI、API、自动化、集成、约定）
- 没有则写"无"

### 持续跟进
- （悬而未决：失败任务、未完成配置、未回复问题、未安装依赖、待确认的事项）

### 用户偏好 / 习惯
- （从对话中观察到的用户工作风格、偏好变化、禁区）

硬规则：
- 每节不超过 5 条
- 没有就写"无"，不凑数
- 文件 < 200 字或全是系统消息时，输出单行：\`无内容可总结\`
- 用"完成/新增/跟进"动词开头，每条 1 行
- 不要复述具体 Q&A 内容，只提炼主题
- 涉及能力时引用具体名字（如 \`quark-baocun\` skill、\`ANTHROPIC_BASE_URL_2\`）`;
  },
};
