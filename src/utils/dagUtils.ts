/**
 * DAG工作流编辑器工具函数
 * 包含贝塞尔曲线路径计算、SVG导出等可独立测试的纯函数
 */
import type { WorkflowGraph, WorkflowNode, WorkflowEdge } from '@shared/types';

// 节点尺寸常量
export const NODE_WIDTH = 200;
export const NODE_HEADER_HEIGHT = 40;
const PORT_SPACING = 24;
const PORT_PADDING = 12;

/**
 * 计算节点高度
 * @param node 工作流节点
 * @returns 节点像素高度
 */
export function calculateNodeHeight(node: WorkflowNode): number {
  const maxPorts = Math.max(node.inputPorts.length, node.outputPorts.length, 1);
  return NODE_HEADER_HEIGHT + PORT_PADDING * 2 + Math.max(0, (maxPorts - 1)) * PORT_SPACING + 8;
}

/**
 * 计算端口在节点内的Y坐标
 * @param index 端口索引
 * @param total 端口总数
 * @param nodeHeight 节点高度
 * @returns Y坐标
 */
export function getPortY(index: number, total: number, nodeHeight: number): number {
  if (total === 0) return nodeHeight / 2;
  if (total === 1) return nodeHeight / 2;
  const startY = NODE_HEADER_HEIGHT + PORT_PADDING;
  return startY + index * PORT_SPACING;
}

/**
 * 生成唯一ID
 * @param prefix ID前缀
 * @returns 唯一标识符
 */
export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * 计算贝塞尔曲线路径（用于节点连线）
 * @param sourceX 起点X
 * @param sourceY 起点Y
 * @param targetX 终点X
 * @param targetY 终点Y
 * @returns SVG路径字符串
 */
export function getBezierPath(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number
): string {
  const dx = Math.abs(targetX - sourceX);
  const controlOffset = Math.max(50, dx * 0.5);
  return `M ${sourceX} ${sourceY} C ${sourceX + controlOffset} ${sourceY}, ${targetX - controlOffset} ${targetY}, ${targetX} ${targetY}`;
}

/**
 * 获取两个节点之间的边线路径
 * @param edge 边定义
 * @param nodes 节点数组
 * @returns SVG路径字符串，如果节点不存在返回空字符串
 */
export function getEdgePath(edge: WorkflowEdge, nodes: WorkflowNode[]): string {
  const sourceNode = nodes.find(n => n.id === edge.source);
  const targetNode = nodes.find(n => n.id === edge.target);
  if (!sourceNode || !targetNode) return '';

  const sourcePortIndex = sourceNode.outputPorts.findIndex(p => p.id === edge.sourcePort);
  const targetPortIndex = targetNode.inputPorts.findIndex(p => p.id === edge.targetPort);

  const sourceHeight = calculateNodeHeight(sourceNode);
  const targetHeight = calculateNodeHeight(targetNode);

  const sourceY = sourceNode.position.y + getPortY(sourcePortIndex, sourceNode.outputPorts.length, sourceHeight);
  const targetY = targetNode.position.y + getPortY(targetPortIndex, targetNode.inputPorts.length, targetHeight);

  const sourceX = sourceNode.position.x + NODE_WIDTH;
  const targetX = targetNode.position.x;

  return getBezierPath(sourceX, sourceY, targetX, targetY);
}

/**
 * 将工作流图导出为SVG字符串
 * @param graph 工作流图
 * @param options 导出选项
 * @returns SVG字符串
 */
export function exportGraphToSVG(
  graph: WorkflowGraph,
  options: {
    padding?: number;
    nodeColor?: string;
    edgeColor?: string;
    selectedNodeId?: string | null;
    selectedEdgeId?: string | null;
  } = {}
): string {
  const {
    padding = 50,
    edgeColor = '#475569',
    selectedEdgeColor = '#14b8a6',
  } = options;

  if (graph.nodes.length === 0) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><text x="200" y="150" text-anchor="middle" fill="#94a3b8">空工作流</text></svg>';
  }

  // 计算边界
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  graph.nodes.forEach(node => {
    const h = calculateNodeHeight(node);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, node.position.y + h);
  });

  const width = maxX - minX + padding * 2;
  const height = maxY - minY + padding * 2;
  const offsetX = -minX + padding;
  const offsetY = -minY + padding;

  // 节点类型颜色映射
  const nodeColors: Record<string, { fill: string; stroke: string; header: string }> = {
    input: { fill: '#064e3b', stroke: '#10b981', header: '#059669' },
    output: { fill: '#1e3a5f', stroke: '#3b82f6', header: '#2563eb' },
    tool: { fill: '#1e293b', stroke: '#6366f1', header: '#4f46e5' },
    branch: { fill: '#422006', stroke: '#f59e0b', header: '#d97706' },
    merge: { fill: '#3b0764', stroke: '#a855f7', header: '#9333ea' },
  };

  let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  svg += `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n`;
  svg += `  <defs>\n`;
  svg += `    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">\n`;
  svg += `      <polygon points="0 0, 10 3.5, 0 7" fill="${edgeColor}"/>\n`;
  svg += `    </marker>\n`;
  svg += `    <marker id="arrowhead-selected" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">\n`;
  svg += `      <polygon points="0 0, 10 3.5, 0 7" fill="${selectedEdgeColor}"/>\n`;
  svg += `    </marker>\n`;
  svg += `  </defs>\n`;
  svg += `  <rect width="100%" height="100%" fill="#0f172a"/>\n`;

  // 绘制边
  graph.edges.forEach(edge => {
    const path = getEdgePath(edge, graph.nodes);
    if (path) {
      const isSelected = edge.id === options.selectedEdgeId;
      const transformedPath = path.replace(
        /M\s+([\d.]+)\s+([\d.]+)/,
        (_, x, y) => `M ${parseFloat(x) + offsetX} ${parseFloat(y) + offsetY}`
      ).replace(
        /C\s+([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+)/,
        (_, x1, y1, x2, y2, x3, y3) => 
          `C ${parseFloat(x1) + offsetX} ${parseFloat(y1) + offsetY}, ${parseFloat(x2) + offsetX} ${parseFloat(y2) + offsetY}, ${parseFloat(x3) + offsetX} ${parseFloat(y3) + offsetY}`
      );
      const stroke = isSelected ? selectedEdgeColor : edgeColor;
      const strokeWidth = isSelected ? 3 : 2;
      const marker = isSelected ? 'url(#arrowhead-selected)' : 'url(#arrowhead)';
      svg += `  <path d="${transformedPath}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="none" marker-end="${marker}"/>\n`;
    }
  });

  // 绘制节点
  graph.nodes.forEach(node => {
    const h = calculateNodeHeight(node);
    const x = node.position.x + offsetX;
    const y = node.position.y + offsetY;
    const colors = nodeColors[node.type] || nodeColors.tool;
    const isSelected = node.id === options.selectedNodeId;

    // 节点矩形
    svg += `  <g>\n`;
    svg += `    <rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${h}" rx="8" fill="${colors.fill}" stroke="${isSelected ? '#fff' : colors.stroke}" stroke-width="${isSelected ? 2 : 1}"/>\n`;
    // 标题栏
    svg += `    <rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${NODE_HEADER_HEIGHT}" rx="8" fill="${colors.header}"/>\n`;
    svg += `    <rect x="${x}" y="${y + 20}" width="${NODE_WIDTH}" height="${NODE_HEADER_HEIGHT - 20}" fill="${colors.header}"/>\n`;
    // 标签
    svg += `    <text x="${x + 10}" y="${y + 25}" fill="white" font-family="sans-serif" font-size="12" font-weight="bold">${escapeXml(node.label)}</text>\n`;
    // 工具信息
    if (node.toolId) {
      svg += `    <text x="${x + 10}" y="${y + NODE_HEADER_HEIGHT + 16}" fill="#64748b" font-family="sans-serif" font-size="10">${escapeXml(node.toolId)}</text>\n`;
    }
    svg += `  </g>\n`;
  });

  svg += `</svg>`;
  return svg;
}

/**
 * XML特殊字符转义
 */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * 验证工作流图的基本完整性
 * @param graph 工作流图
 * @returns 验证结果，包含错误列表
 */
export function validateGraph(graph: WorkflowGraph): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nodeIds = new Set(graph.nodes.map(n => n.id));

  // 检查节点ID唯一性
  if (nodeIds.size !== graph.nodes.length) {
    errors.push('存在重复的节点ID');
  }

  // 检查边引用的节点是否存在
  graph.edges.forEach(edge => {
    if (!nodeIds.has(edge.source)) {
      errors.push(`边 ${edge.id} 引用了不存在的源节点: ${edge.source}`);
    }
    if (!nodeIds.has(edge.target)) {
      errors.push(`边 ${edge.id} 引用了不存在的目标节点: ${edge.target}`);
    }
  });

  // 检查是否存在孤立节点（没有任何连接）
  const connectedNodes = new Set<string>();
  graph.edges.forEach(e => {
    connectedNodes.add(e.source);
    connectedNodes.add(e.target);
  });
  graph.nodes.forEach(n => {
    if (n.type !== 'input' && n.type !== 'output' && !connectedNodes.has(n.id)) {
      warnings.push(`节点 ${n.label} (${n.id}) 没有任何连接`);
    }
  });

  // 检查是否有输入节点
  const hasInput = graph.nodes.some(n => n.type === 'input');
  const hasOutput = graph.nodes.some(n => n.type === 'output');
  if (!hasInput && graph.nodes.length > 0) {
    warnings.push('工作流中没有输入节点');
  }
  if (!hasOutput && graph.nodes.length > 0) {
    warnings.push('工作流中没有输出节点');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
