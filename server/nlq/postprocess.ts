/**
 * 查询结果后处理
 * 裁剪、聚合、提取证据、生成子图
 */

import { GraphNode, GraphEdge, GraphData, EvidenceItem } from "@/lib/types";
import { getConfig } from "@/lib/config";

const RELATION_FIELDS: Record<
  string,
  { targetType: string; edgeType: string; label: string }
> = {
  natures: { targetType: "Nature", edgeType: "HAS_NATURE", label: "具有药性" },
  flavors: { targetType: "Flavor", edgeType: "HAS_FLAVOR", label: "包含药味" },
  meridians: { targetType: "Meridian", edgeType: "HAS_MERIDIAN", label: "归经于" },
  efficacies: { targetType: "Efficacy", edgeType: "HAS_EFFICACY", label: "具有功效" },
};

const TYPE_TO_RELATION_FIELD: Record<string, keyof typeof RELATION_FIELDS> = {
  Nature: "natures",
  Flavor: "flavors",
  Meridian: "meridians",
  Efficacy: "efficacies",
};

function getEntityName(item: any): string | undefined {
  return item?.name || item?.doc_id || item?.id;
}

function getNodeId(type: string, itemOrName: any): string {
  const name = typeof itemOrName === "string" ? itemOrName : getEntityName(itemOrName);
  return `${type}:${name}`;
}

/**
 * 从查询结果中提取节点和边（中医药图谱版本）
 */
export function extractGraphFromResult(result: any): GraphData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  function addNode(item: any, type: string) {
    if (!item) return;
    const name = getEntityName(item);
    if (!name) return;
    const nodeId = getNodeId(type, name);
    
    if (!nodeIds.has(nodeId)) {
      nodeIds.add(nodeId);
      nodes.push({
        id: nodeId,
        label: name,
        type: type,
        properties: { ...item },
      });
    }
  }

  function addEdge(sourceId: string, targetId: string, type: string, properties: any = {}) {
    const edgeId = `${sourceId}-${type}-${targetId}`;
    
    if (!edgeIds.has(edgeId)) {
      edgeIds.add(edgeId);
      edges.push({
        id: edgeId,
        source: sourceId,
        target: targetId,
        type: type,
        properties,
      });
    }
  }

  function processMedicine(medicine: any) {
    const medicineName = getEntityName(medicine);
    if (!medicineName) return;

    addNode(medicine, "Medicine");
    const medicineId = getNodeId("Medicine", medicineName);

    for (const [field, config] of Object.entries(RELATION_FIELDS)) {
      const relatedItems = medicine[field];
      if (!Array.isArray(relatedItems)) continue;

      relatedItems.forEach((related) => {
        const relatedName = getEntityName(related);
        if (!relatedName) return;

        addNode(related, config.targetType);
        addEdge(medicineId, getNodeId(config.targetType, relatedName), config.edgeType, {
          label: config.label,
        });
      });
    }
  }

  function processAttributeEntity(entity: any, type: string) {
    const entityName = getEntityName(entity);
    if (!entityName) return;

    addNode(entity, type);

    if (!Array.isArray(entity.medicines)) return;

    const relationField = TYPE_TO_RELATION_FIELD[type];
    const relation = RELATION_FIELDS[relationField];

    entity.medicines.forEach((medicine: any) => {
      const medicineName = getEntityName(medicine);
      if (!medicineName) return;

      processMedicine(medicine);
      addEdge(getNodeId("Medicine", medicineName), getNodeId(type, entityName), relation.edgeType, {
        label: relation.label,
      });
    });
  }

  // 遍历结果对象（中医药版本）
  function traverse(obj: any, parentType?: string) {
    if (!obj || typeof obj !== "object") return;

    // 检查是否是实体数组
    if (Array.isArray(obj)) {
      obj.forEach((item) => traverse(item, parentType));
      return;
    }

    if (obj.name && parentType === "Medicine") {
      processMedicine(obj);
      return;
    }

    if (obj.name && parentType && TYPE_TO_RELATION_FIELD[parentType]) {
      processAttributeEntity(obj, parentType);
      return;
    }

    // 递归处理对象的键
    for (const [key, value] of Object.entries(obj)) {
      if (key === "medicines") {
        traverse(value, "Medicine");
      } else if (key === "natures") {
        traverse(value, "Nature");
      } else if (key === "flavors") {
        traverse(value, "Flavor");
      } else if (key === "meridians") {
        traverse(value, "Meridian");
      } else if (key === "efficacies") {
        traverse(value, "Efficacy");
      } else {
        traverse(value, parentType);
      }
    }
  }

  traverse(result);

  console.log(`[GraphExtraction] 提取了 ${nodes.length} 个节点和 ${edges.length} 条边`);
  if (nodes.length > 0) {
    console.log(`[GraphExtraction] 第一个节点:`, nodes[0].id, nodes[0].label, nodes[0].type);
  }
  if (edges.length > 0) {
    console.log(`[GraphExtraction] 边的类型分布:`, {
      HAS_NATURE: edges.filter(e => e.type === 'HAS_NATURE').length,
      HAS_FLAVOR: edges.filter(e => e.type === 'HAS_FLAVOR').length,
      HAS_MERIDIAN: edges.filter(e => e.type === 'HAS_MERIDIAN').length,
      HAS_EFFICACY: edges.filter(e => e.type === 'HAS_EFFICACY').length,
    });
    console.log(`[GraphExtraction] 第一条边示例:`, edges[0]);
  }

  return { nodes, edges };
}

/**
 * 裁剪图数据以符合大小限制
 */
export function trimGraph(graph: GraphData): GraphData {
  const config = getConfig();
  
  const nodes = graph.nodes.slice(0, config.nlq.maxNodes);
  const nodeIds = new Set(nodes.map((n) => n.id));
  
  // 只保留两端都在节点集合中的边
  const edges = graph.edges
    .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
    .slice(0, config.nlq.maxEdges);

  return { nodes, edges };
}

function collectRelationNames(entity: any, field: string): string[] {
  const value = entity?.[field];
  if (!Array.isArray(value)) return [];
  return value.map(getEntityName).filter(Boolean) as string[];
}

function buildRelationEdgeIds(medicine: any, field: string): string[] {
  const medicineName = getEntityName(medicine);
  const relation = RELATION_FIELDS[field];
  if (!medicineName || !relation || !Array.isArray(medicine?.[field])) return [];

  return medicine[field]
    .map((related: any) => {
      const relatedName = getEntityName(related);
      if (!relatedName) return null;
      return `${getNodeId("Medicine", medicineName)}-${relation.edgeType}-${getNodeId(
        relation.targetType,
        relatedName
      )}`;
    })
    .filter(Boolean) as string[];
}

/**
 * 从查询结果生成证据项（中医药图谱版本）
 */
export function generateEvidence(result: any, graph: GraphData): EvidenceItem[] {
  void graph;
  const evidence: EvidenceItem[] = [];

  if (result.medicines && Array.isArray(result.medicines)) {
    result.medicines.slice(0, 6).forEach((medicine: any) => {
      const medicineName = getEntityName(medicine);
      if (!medicineName) return;

      const natures = collectRelationNames(medicine, "natures");
      const flavors = collectRelationNames(medicine, "flavors");
      const meridians = collectRelationNames(medicine, "meridians");
      const efficacies = collectRelationNames(medicine, "efficacies");

      const nodeIds = [
        getNodeId("Medicine", medicineName),
        ...natures.map((name) => getNodeId("Nature", name)),
        ...flavors.map((name) => getNodeId("Flavor", name)),
        ...meridians.map((name) => getNodeId("Meridian", name)),
        ...efficacies.map((name) => getNodeId("Efficacy", name)),
      ];

      const edgeIds = [
        ...buildRelationEdgeIds(medicine, "natures"),
        ...buildRelationEdgeIds(medicine, "flavors"),
        ...buildRelationEdgeIds(medicine, "meridians"),
        ...buildRelationEdgeIds(medicine, "efficacies"),
      ];

      const parts = [
        natures.length ? `药性：${natures.join("、")}` : "",
        flavors.length ? `药味：${flavors.join("、")}` : "",
        meridians.length ? `归经：${meridians.join("、")}` : "",
        efficacies.length ? `功效：${efficacies.join("、")}` : "",
      ].filter(Boolean);

      evidence.push({
        text: `【${medicineName}】${parts.length ? ` - ${parts.join("；")}` : ""}`,
        nodeIds,
        edgeIds,
      });
    });
  }

  for (const [field, config] of Object.entries(RELATION_FIELDS)) {
    const attributeItems = result[field];
    if (!Array.isArray(attributeItems)) continue;

    attributeItems.slice(0, 6).forEach((item: any) => {
      const itemName = getEntityName(item);
      if (!itemName) return;

      const medicines = Array.isArray(item.medicines) ? item.medicines : [];
      const medicineNames = medicines.map(getEntityName).filter(Boolean) as string[];
      const nodeIds = [
        getNodeId(config.targetType, itemName),
        ...medicineNames.map((name) => getNodeId("Medicine", name)),
      ];
      const edgeIds = medicineNames.map(
        (name) =>
          `${getNodeId("Medicine", name)}-${config.edgeType}-${getNodeId(
            config.targetType,
            itemName
          )}`
      );

      evidence.push({
        text: `${config.label}【${itemName}】关联中药：${
          medicineNames.length ? medicineNames.join("、") : "暂无"
        }`,
        nodeIds,
        edgeIds,
      });
    });
  }

  return evidence.slice(0, 6); // 最多返回 6 条证据
}

/**
 * 裁剪查询结果（减少 payload 大小）
 */
export function trimQueryResult(result: any, maxDepth: number = 3): any {
  const config = getConfig();
  
  function trim(obj: any, depth: number): any {
    if (depth > maxDepth || obj === null || obj === undefined) {
      return obj;
    }

    if (Array.isArray(obj)) {
      // 限制数组长度
      return obj.slice(0, config.nlq.maxRows).map((item) => trim(item, depth + 1));
    }

    if (typeof obj === "object") {
      const trimmed: any = {};
      
      for (const [key, value] of Object.entries(obj)) {
        // 跳过一些不必要的字段
        if (key.startsWith("__")) continue;
        
        trimmed[key] = trim(value, depth + 1);
      }
      
      return trimmed;
    }

    return obj;
  }

  return trim(result, 0);
}

