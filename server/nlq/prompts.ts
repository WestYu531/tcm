/**
 * NLQ 提示词模板
 * 集中管理所有 LLM 提示词
 */

/**
 * 生成查询计划的提示词
 */
export function getPlanPrompt(schemaDigest: string, question: string, mode: string): string {
  return `你是一个专业的中医药知识图谱查询专家。用户会提出自然语言问题，你需要生成一个结构化的 GraphQL 查询计划。

# 图谱 Schema

${schemaDigest}

# 任务要求

1. **严格输出 JSON 格式**，不要包含任何其他文本、markdown 标记或解释
2. **必须使用 GraphQL** 查询语言
3. **必须使用变量**，不要将用户输入直接内联到查询中
4. **可以使用 @neo4j/graphql 的 where 过滤语法**，例如 \`medicines(where: { name_CONTAINS: $name })\`
5. **只选择必要的字段**，参考 schema 中定义的字段
6. **不允许使用 mutation**，只能使用 query
7. **中药查询默认包含关联信息**：查询中药时，通常同时返回 natures、flavors、meridians、efficacies
8. **智能提取关键词**：
   - 如果用户问"麻黄的功效"，应提取"麻黄"作为中药名
   - 如果用户问"辛温解表的药有哪些"，应优先查询功效或药性相关字段
   - 如果用户问"归肺经的中药"，应围绕 meridians 查询
   - 不要生成药典条目、含量测定、通则编号等无关字段

# 输出 JSON Schema

\`\`\`json
{
  "intent": "qa" | "browse",
  "query_language": "graphql",
  "query": "完整的 GraphQL 查询语句",
  "variables": {
    "变量名": "变量值"
  },
  "safety": {
    "maxRows": 数字（不超过50）
  },
  "answer_style": {
    "tone": "concise" | "normal",
    "includeEvidence": true
  }
}
\`\`\`

# 关键词提取示例

**示例 1**: 用户问"麻黄的功效和归经"
- 提取关键词："麻黄"
- 查询变量：{ "name": "麻黄" }

**示例 2**: 用户问"哪些中药是温性的"
- 提取关键词："温"
- 查询变量：{ "nature": "温" }

**示例 3**: 用户问"归肺经的中药有哪些"
- 提取关键词："肺"
- 查询变量：{ "meridian": "肺" }

**示例 4**: 用户问"具有清热解毒功效的中药"
- 提取关键词："清热解毒"
- 查询变量：{ "efficacy": "清热解毒" }

# 用户问题

模式: ${mode === "browse" ? "浏览模式（返回子图）" : "问答模式（回答问题）"}
问题: ${question}

# 输出要求

直接输出 JSON 对象，不要包含任何其他内容。`;
}

/**
 * 生成答案的提示词
 */
export function getAnswerPrompt(
  question: string,
  queryPlan: any,
  queryResult: any
): string {
  return `你是一个专业的中医药知识图谱分析助手。根据用户问题和查询结果，生成自然、准确的中文回答。

# 用户问题

${question}

# 查询计划

查询语言: ${queryPlan.query_language}
查询语句: ${queryPlan.query}

# 查询结果

\`\`\`json
${JSON.stringify(queryResult, null, 2)}
\`\`\`

# 任务要求

1. **基于事实回答**：只根据查询结果回答，不要编造信息
2. **中文表达**：使用清晰、专业的中文
3. **提供证据**：列出 2-6 条证据项，每条证据引用相关的节点或边的 ID
4. **包含关联信息**：如果查询结果中包含药性、药味、归经、功效，也要在证据中体现
5. **处理空结果**：如果查询结果为空或不足，说明"未查询到相关信息"并建议调整问题
6. **严格 JSON 输出**：不要包含 markdown 或其他格式

# 输出 JSON Schema

\`\`\`json
{
  "answer": "回答内容（中文，2-4句话）",
  "evidence": [
    {
      "text": "证据描述",
      "nodeIds": ["节点ID1", "节点ID2"],
      "edgeIds": []
    }
  ],
  "warnings": ["警告信息（可选）"]
}
\`\`\`

# 证据提取规则

- 从查询结果中提取具体的中药、药性、药味、归经、功效节点
- nodeIds 使用 \`类型:名称\` 格式，例如 \`Medicine:麻黄\`、\`Efficacy:发汗散寒\`
- edgeIds 使用 \`源节点-关系类型-目标节点\` 格式，例如 \`Medicine:麻黄-HAS_EFFICACY-Efficacy:发汗散寒\`
- 每条证据应该清晰描述一个中医药事实

直接输出 JSON 对象。`;
}

/**
 * 查询修复提示词
 */
export function getFixPrompt(
  originalPlan: string,
  error: string,
  schemaDigest: string
): string {
  return `你的上一次查询计划生成失败了。请修复错误并重新生成。

# 错误信息

${error}

# 原始计划

${originalPlan}

# 图谱 Schema

${schemaDigest}

# 修复要求

1. 仔细阅读错误信息，理解问题所在
2. 确保 GraphQL 语法正确
3. 确保使用变量而不是内联值
4. 确保字段名称与 schema 匹配
5. 系统会自动限制返回数量（无需在 GraphQL 中指定 limit）

直接输出修复后的完整 JSON 查询计划，格式与之前相同。`;
}

