/**
 * Neo4j GraphQL Schema 定义 - 中医药图谱专用版
 *
 * 这里手写 GraphQL schema 和 resolver，避免 Next.js 打包时 @neo4j/graphql
 * 与 Apollo Server 加载不同 graphql realm 导致运行时冲突。
 */

import {
  GraphQLInputObjectType,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLSchema,
  GraphQLString,
} from "graphql";
import { getNeo4jSession } from "./context";

type GraphNode = { name: string };

const LIMIT = 50;

const NameWhereInput = new GraphQLInputObjectType({
  name: "NameWhereInput",
  fields: {
    name: { type: GraphQLString },
    name_EQ: { type: GraphQLString },
    name_CONTAINS: { type: GraphQLString },
  },
});

function extractNameFilter(args: any): string | undefined {
  return args?.where?.name_CONTAINS || args?.where?.name_EQ || args?.where?.name || args?.name;
}

async function runReadQuery<T>(query: string, params: Record<string, any>, mapRecord: (record: any) => T): Promise<T[]> {
  const session = getNeo4jSession();

  try {
    const result = await session.run(query, params);
    return result.records.map(mapRecord);
  } finally {
    await session.close();
  }
}

function nodeToName(recordKey: string) {
  return (record: any): GraphNode => {
    const node = record.get(recordKey);
    return { name: node.properties.name || "" };
  };
}

async function findNodes(label: string, args: any): Promise<GraphNode[]> {
  const name = extractNameFilter(args);
  const query = `
    MATCH (n:${label})
    ${name ? "WHERE n.name CONTAINS $name" : ""}
    RETURN n
    ORDER BY n.name
    LIMIT ${LIMIT}
  `;

  return runReadQuery(query, { name }, nodeToName("n"));
}

async function findRelatedFromMedicine(
  medicineName: string,
  relationship: string,
  targetLabel: string
): Promise<GraphNode[]> {
  const query = `
    MATCH (m:Medicine {name: $medicineName})-[:${relationship}]->(n:${targetLabel})
    RETURN n
    ORDER BY n.name
    LIMIT ${LIMIT}
  `;

  return runReadQuery(query, { medicineName }, nodeToName("n"));
}

async function findMedicinesByAttribute(
  attributeLabel: string,
  relationship: string,
  attributeName: string
): Promise<GraphNode[]> {
  const query = `
    MATCH (m:Medicine)-[:${relationship}]->(n:${attributeLabel} {name: $attributeName})
    RETURN m
    ORDER BY m.name
    LIMIT ${LIMIT}
  `;

  return runReadQuery(query, { attributeName }, nodeToName("m"));
}

let MedicineType: GraphQLObjectType;
let NatureType: GraphQLObjectType;
let FlavorType: GraphQLObjectType;
let MeridianType: GraphQLObjectType;
let EfficacyType: GraphQLObjectType;

MedicineType = new GraphQLObjectType({
  name: "Medicine",
  fields: () => ({
    name: { type: new GraphQLNonNull(GraphQLString) },
    natures: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(NatureType))),
      resolve: (medicine: GraphNode) => findRelatedFromMedicine(medicine.name, "具有药性", "Nature"),
    },
    flavors: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(FlavorType))),
      resolve: (medicine: GraphNode) => findRelatedFromMedicine(medicine.name, "包含药味", "Flavor"),
    },
    meridians: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MeridianType))),
      resolve: (medicine: GraphNode) => findRelatedFromMedicine(medicine.name, "归经于", "Meridian"),
    },
    efficacies: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(EfficacyType))),
      resolve: (medicine: GraphNode) => findRelatedFromMedicine(medicine.name, "具有功效", "Efficacy"),
    },
  }),
});

NatureType = new GraphQLObjectType({
  name: "Nature",
  fields: () => ({
    name: { type: new GraphQLNonNull(GraphQLString) },
    medicines: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MedicineType))),
      resolve: (nature: GraphNode) => findMedicinesByAttribute("Nature", "具有药性", nature.name),
    },
  }),
});

FlavorType = new GraphQLObjectType({
  name: "Flavor",
  fields: () => ({
    name: { type: new GraphQLNonNull(GraphQLString) },
    medicines: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MedicineType))),
      resolve: (flavor: GraphNode) => findMedicinesByAttribute("Flavor", "包含药味", flavor.name),
    },
  }),
});

MeridianType = new GraphQLObjectType({
  name: "Meridian",
  fields: () => ({
    name: { type: new GraphQLNonNull(GraphQLString) },
    medicines: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MedicineType))),
      resolve: (meridian: GraphNode) => findMedicinesByAttribute("Meridian", "归经于", meridian.name),
    },
  }),
});

EfficacyType = new GraphQLObjectType({
  name: "Efficacy",
  fields: () => ({
    name: { type: new GraphQLNonNull(GraphQLString) },
    medicines: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MedicineType))),
      resolve: (efficacy: GraphNode) => findMedicinesByAttribute("Efficacy", "具有功效", efficacy.name),
    },
  }),
});

const QueryType = new GraphQLObjectType({
  name: "Query",
  fields: {
    medicines: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MedicineType))),
      args: {
        name: { type: GraphQLString },
        where: { type: NameWhereInput },
      },
      resolve: (_source, args) => findNodes("Medicine", args),
    },
    natures: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(NatureType))),
      args: {
        name: { type: GraphQLString },
        where: { type: NameWhereInput },
      },
      resolve: (_source, args) => findNodes("Nature", args),
    },
    flavors: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(FlavorType))),
      args: {
        name: { type: GraphQLString },
        where: { type: NameWhereInput },
      },
      resolve: (_source, args) => findNodes("Flavor", args),
    },
    meridians: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(MeridianType))),
      args: {
        name: { type: GraphQLString },
        where: { type: NameWhereInput },
      },
      resolve: (_source, args) => findNodes("Meridian", args),
    },
    efficacies: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(EfficacyType))),
      args: {
        name: { type: GraphQLString },
        where: { type: NameWhereInput },
      },
      resolve: (_source, args) => findNodes("Efficacy", args),
    },
  },
});

const schema = new GraphQLSchema({
  query: QueryType,
});

/**
 * 生成可执行的 Schema
 */
export async function getExecutableSchema() {
  return schema;
}

/**
 * 获取 Schema 摘要信息（用于同步 LLM 的认知）
 */
export function getSchemaDigest(): string {
  return `
# 中医药知识图谱 Schema

## 节点类型

### Medicine (中药)
- name: String (药名)
- 关系: natures (具有药性), flavors (包含药味), meridians (归经于), efficacies (具有功效)

### Nature (药性) / Flavor (药味) / Meridian (归经) / Efficacy (功效)
- name: String (名称)
- 反向关系: medicines

## 查询示例

查询麻黄的功效和药性:
\`\`\`graphql
query SearchMedicine($name: String!) {
  medicines(where: { name_CONTAINS: $name }) {
    name
    natures { name }
    efficacies { name }
  }
}
\`\`\`
`.trim();
}