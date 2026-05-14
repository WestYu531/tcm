/**
 * Schema Digest 生成与缓存
 * 为 LLM 提供简化的中医药图谱 schema 信息
 */

import { getSchemaDigest as getGraphQLSchemaDigest } from "../graphql/schema";

let cachedDigest: string | null = null;

export function getSchemaDigest(): string {
  if (!cachedDigest) {
    cachedDigest = generateSchemaDigest();
  }
  return cachedDigest;
}

function generateSchemaDigest(): string {
  const digest = `
# 中医药知识图谱 Schema

## 节点类型 (Nodes)

### Medicine (中药)
- name: String (中药名称，例如"麻黄")

### Nature (药性)
- name: String (例如"温"、"寒")

### Flavor (药味)
- name: String (例如"辛"、"甘")

### Meridian (归经)
- name: String (例如"肺经"、"脾经")

### Efficacy (功效)
- name: String (例如"发汗散寒"、"利水消肿")

## 关系类型 (Relationships)

### 具有药性
- 从 Medicine 到 Nature

### 包含药味
- 从 Medicine 到 Flavor

### 归经于
- 从 Medicine 到 Meridian

### 具有功效
- 从 Medicine 到 Efficacy

## GraphQL 查询语法

**重要**：当前服务端使用 @neo4j/graphql 生成 GraphQL API，请使用 where 过滤语法。

### 查询中药及其所有药性、功效
\`\`\`graphql
query SearchMedicines($name: String!) {
  medicines(where: { name_CONTAINS: $name }) {
    name
    natures { name }
    flavors { name }
    meridians { name }
    efficacies { name }
  }
}
\`\`\`
`;
  
  const suggestions = `
# 查询最佳实践

1. **使用变量**: 将用户输入作为变量传递，例如 \`$name: String\`
2. **查询某味中药**:
\`\`\`graphql
query SearchMedicine($name: String!) {
  medicines(where: { name_CONTAINS: $name }) {
    name
    natures { name }
    flavors { name }
    meridians { name }
    efficacies { name }
  }
}
\`\`\`

3. **按药性查询中药**:
\`\`\`graphql
query SearchByNature($nature: String!) {
  natures(where: { name_CONTAINS: $nature }) {
    name
    medicines {
      name
      flavors { name }
      meridians { name }
      efficacies { name }
    }
  }
}
\`\`\`

4. **按功效查询中药**:
\`\`\`graphql
query SearchByEfficacy($efficacy: String!) {
  efficacies(where: { name_CONTAINS: $efficacy }) {
    name
    medicines {
      name
      natures { name }
      flavors { name }
      meridians { name }
    }
  }
}
\`\`\`
`;

  return digest + suggestions;
}

export function clearSchemaDigestCache(): void {
  cachedDigest = null;
}

// 同步更新底层的实体和关系注册
export function getEntityTypes(): string[] {
  return ["Medicine", "Nature", "Flavor", "Meridian", "Efficacy"];
}

export function getRelationshipTypes(): string[] {
  return ["具有药性", "包含药味", "归经于", "具有功效"];
}

export function getEntityFields(entityType: string): string[] {
  const fieldMap: Record<string, string[]> = {
    Medicine: ["name"],
    Nature: ["name"],
    Flavor: ["name"],
    Meridian: ["name"],
    Efficacy: ["name"],
  };
  
  return fieldMap[entityType] || ["name"];
}