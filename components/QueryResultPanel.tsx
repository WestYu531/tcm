/**
 * 查询结果面板组件
 * 显示原始的 GraphQL 查询结果
 */

"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Database, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "./ui/button";

interface QueryResultPanelProps {
  result: any;
  onNodeClick?: (nodeId: string) => void;
}

const relationSections = [
  { key: "natures", label: "药性", type: "Nature", className: "bg-red-100 text-red-700" },
  { key: "flavors", label: "药味", type: "Flavor", className: "bg-orange-100 text-orange-700" },
  { key: "meridians", label: "归经", type: "Meridian", className: "bg-blue-100 text-blue-700" },
  { key: "efficacies", label: "功效", type: "Efficacy", className: "bg-green-100 text-green-700" },
];

function getNodeId(type: string, name?: string) {
  return name ? `${type}:${name}` : "";
}

function getNames(items: any[] | undefined) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => item?.name).filter(Boolean);
}

export function QueryResultPanel({ result, onNodeClick }: QueryResultPanelProps) {
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());

  // 当 result 变化时，重置展开状态
  React.useEffect(() => {
    setExpandedItems(new Set());
  }, [result]);

  const medicines = Array.isArray(result?.medicines) ? result.medicines : [];
  const attributeGroups = relationSections.flatMap((section) =>
    Array.isArray(result?.[section.key])
      ? result[section.key].map((item: any) => ({ ...section, item }))
      : []
  );

  if (!result || (medicines.length === 0 && attributeGroups.length === 0)) {
    return null;
  }

  const toggleExpand = (index: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedItems(newExpanded);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <Database className="mr-2 h-5 w-5 text-blue-600" />
            数据库检索结果
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
              qwen-flash
            </span>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
              {medicines.length || attributeGroups.length} 条
            </span>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {medicines.map((medicine: any, index: number) => {
            const isExpanded = expandedItems.has(index);
            const natures = getNames(medicine.natures);
            const flavors = getNames(medicine.flavors);
            const meridians = getNames(medicine.meridians);
            const efficacies = getNames(medicine.efficacies);
            
            // 确保唯一的 key
            const uniqueKey = medicine.name ? `medicine-${medicine.name}` : `medicine-idx-${index}`;

            return (
              <div
                key={uniqueKey}
                className="rounded-md border bg-white"
              >
                {/* 标题栏 */}
                <div className="flex items-start justify-between p-3">
                  <div className="flex-1">
                    <button
                      onClick={() => onNodeClick?.(getNodeId("Medicine", medicine.name))}
                      className="text-left hover:underline"
                    >
                      <h3 className="font-semibold text-blue-600">
                        {medicine.name}
                      </h3>
                    </button>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-blue-700">
                        中药
                      </span>
                      {natures.length > 0 && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">
                          药性：{natures.join("、")}
                        </span>
                      )}
                      {flavors.length > 0 && (
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-orange-700">
                          药味：{flavors.join("、")}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleExpand(index)}
                    className="ml-2"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                {/* 功效预览 */}
                {!isExpanded && efficacies.length > 0 && (
                  <div className="border-t bg-muted/30 px-3 py-2">
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      功效：{efficacies.join("、")}
                    </p>
                  </div>
                )}

                {/* 展开的详细内容 */}
                {isExpanded && (
                  <div className="border-t p-3">
                    <div className="space-y-3">
                      {relationSections.map((section) => {
                        const relatedItems = medicine[section.key];
                        if (!Array.isArray(relatedItems) || relatedItems.length === 0) return null;

                        return (
                          <div key={section.key}>
                            <h4 className="mb-2 text-sm font-semibold">
                              {section.label} ({relatedItems.length})：
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {relatedItems.map((related: any, relIdx: number) => {
                                const relatedKey = related.name
                                  ? `${section.key}-${related.name}`
                                  : `${section.key}-${index}-${relIdx}`;
                              return (
                                <button
                                  key={relatedKey}
                                  onClick={() => onNodeClick?.(getNodeId(section.type, related.name))}
                                  className={`rounded px-2 py-1 text-xs hover:opacity-80 ${section.className}`}
                                >
                                  {related.name}
                                </button>
                              );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {attributeGroups.map((group, index) => {
            const key = `attribute-${group.key}-${group.item?.name || index}`;
            const names = getNames(group.item?.medicines);

            return (
              <div key={key} className="rounded-md border bg-white p-3">
                <div className="mb-2 flex items-center gap-2">
                  <button
                    onClick={() => onNodeClick?.(getNodeId(group.type, group.item?.name))}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {group.item?.name}
                  </button>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${group.className}`}>
                    {group.label}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {names.length > 0 ? (
                    names.map((name) => (
                      <button
                        key={name}
                        onClick={() => onNodeClick?.(getNodeId("Medicine", name))}
                        className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700 hover:bg-slate-200"
                      >
                        {name}
                      </button>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">暂无关联中药</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

