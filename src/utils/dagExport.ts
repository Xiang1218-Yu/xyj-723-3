import type { WorkflowGraph, WorkflowNode, WorkflowEdge } from '@shared/types';

/**
 * DAG 工作流 SVG 导出工具
 *
 * DAGCanvas 组件本身在浏览器里用 React + 内联 SVG 渲染工作流，但并未提供
 * “导出为独立 SVG 文件” 的能力。本模块把画布的几何计算（节点尺寸、端口位置、
 * 贝塞尔连线路径）抽离为纯函数，从而：
 *   1) 可在无 DOM 的 Node/测试环境中被单元测试覆盖；
 *   2) 提供 exportGraphToSvg，将任意 WorkflowGraph 序列化为一段可下载的 SVG 字符串，
 *      并且节点数量再多（如 20+、50 个）也能正确输出全部节点与连线。
 *
 * 下列常量与 DAGCanvas/DAGNode 中保持一致，确保导出结果与画布视觉一致。
 */
export const NODE_WIDTH = 200;
export const NODE_HEADER_HEIGHT = 40;
export const PORT_SPACING = 24;
export const PORT_PADDING = 12;
/** 导出画布四周的留白，避免节点贴边 */
export const EXPORT_MARGIN = 40;

/** 计算单个节点高度：与 DAGNode.calculateNodeHeight 保持一致 */
export function calculateNodeHeight(node: WorkflowNode): number {
  const maxPorts = Math.max(node.inputPorts.length, node.outputPorts.length, 1);
  return NODE_HEADER_HEIGHT + PORT_PADDING * 2 + Math.max(0, maxPorts - 1) * PORT_SPACING + 8;
}

/** 计算端口在节点内的纵向偏移：与 DAGNode.getPortY 保持一致 */
export function getPortY(index: number, total: number, nodeHeight: number): number {
  if (total === 0) return nodeHeight / 2;
  if (total === 1) return nodeHeight / 2;
  const startY = NODE_HEADER_HEIGHT + PORT_PADDING;
  return startY + index * PORT_SPACING;
}

/** 生成两点之间的三次贝塞尔曲线路径（与 DAGCanvas.getBezierPath 一致） */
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
 * 计算一条连线在画布坐标系下的路径。
 * 若 source/target 节点或端口不存在，返回 null（视为无法渲染的非法连线）。
 */
export function computeEdgePath(graph: WorkflowGraph, edge: WorkflowEdge): string | null {
  const sourceNode = graph.nodes.find((n) => n.id === edge.source);
  const targetNode = graph.nodes.find((n) => n.id === edge.target);
  if (!sourceNode || !targetNode) return null;

  const sourcePortIndex = sourceNode.outputPorts.findIndex((p) => p.id === edge.sourcePort);
  const targetPortIndex = targetNode.inputPorts.findIndex((p) => p.id === edge.targetPort);
  if (sourcePortIndex === -1 || targetPortIndex === -1) return null;

  const sourceHeight = calculateNodeHeight(sourceNode);
  const targetHeight = calculateNodeHeight(targetNode);

  const sourceY = sourceNode.position.y + getPortY(sourcePortIndex, sourceNode.outputPorts.length, sourceHeight);
  const targetY = targetNode.position.y + getPortY(targetPortIndex, targetNode.inputPorts.length, targetHeight);

  const sourceX = sourceNode.position.x + NODE_WIDTH;
  const targetX = targetNode.position.x;

  return getBezierPath(sourceX, sourceY, targetX, targetY);
}

export interface GraphBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** 计算包含所有节点的最小外接矩形（含四周留白），用于确定导出 SVG 的画布尺寸 */
export function computeGraphBounds(graph: WorkflowGraph): GraphBounds {
  if (graph.nodes.length === 0) {
    return { minX: 0, minY: 0, width: EXPORT_MARGIN * 2, height: EXPORT_MARGIN * 2 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of graph.nodes) {
    const height = calculateNodeHeight(node);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, node.position.y + height);
  }

  return {
    minX: minX - EXPORT_MARGIN,
    minY: minY - EXPORT_MARGIN,
    width: maxX - minX + EXPORT_MARGIN * 2,
    height: maxY - minY + EXPORT_MARGIN * 2,
  };
}

/** 转义 XML 文本内容，避免节点标签中的特殊字符破坏 SVG 结构 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const NODE_FILL: Record<WorkflowNode['type'], string> = {
  input: '#059669',
  output: '#2563eb',
  branch: '#d97706',
  merge: '#9333ea',
  tool: '#0d9488',
};

export interface ExportSvgResult {
  svg: string;
  nodeCount: number;
  edgeCount: number;
  /** 因端口/节点缺失而无法渲染、被跳过的连线数量 */
  skippedEdges: number;
  bounds: GraphBounds;
}

/**
 * 将工作流图导出为一段完整的、自包含的 SVG 字符串。
 * 无论节点数量多少（20+ 乃至 50 个）都会渲染出全部合法节点与连线。
 */
export function exportGraphToSvg(graph: WorkflowGraph): ExportSvgResult {
  const bounds = computeGraphBounds(graph);

  // 连线：先计算路径，过滤掉非法连线
  const edgePaths: string[] = [];
  let skippedEdges = 0;
  for (const edge of graph.edges) {
    const d = computeEdgePath(graph, edge);
    if (!d) {
      skippedEdges += 1;
      continue;
    }
    edgePaths.push(
      `    <path d="${d}" stroke="#475569" stroke-width="2" fill="none" marker-end="url(#arrowhead)" />`
    );
  }

  // 节点：矩形 + 标题文本
  const nodeShapes: string[] = [];
  for (const node of graph.nodes) {
    const height = calculateNodeHeight(node);
    const fill = NODE_FILL[node.type];
    nodeShapes.push(
      `    <g class="dag-node" data-node-id="${escapeXml(node.id)}">\n` +
        `      <rect x="${node.position.x}" y="${node.position.y}" width="${NODE_WIDTH}" height="${height}" rx="8" fill="#0f172a" stroke="${fill}" stroke-width="1.5" />\n` +
        `      <rect x="${node.position.x}" y="${node.position.y}" width="${NODE_WIDTH}" height="${NODE_HEADER_HEIGHT}" rx="8" fill="${fill}" />\n` +
        `      <text x="${node.position.x + 12}" y="${node.position.y + 25}" fill="#ffffff" font-size="14" font-family="sans-serif">${escapeXml(node.label)}</text>\n` +
        `    </g>`
    );
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" ` +
    `width="${bounds.width}" height="${bounds.height}">\n` +
    `  <defs>\n` +
    `    <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">\n` +
    `      <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />\n` +
    `    </marker>\n` +
    `  </defs>\n` +
    `  <g class="edges">\n${edgePaths.join('\n')}\n  </g>\n` +
    `  <g class="nodes">\n${nodeShapes.join('\n')}\n  </g>\n` +
    `</svg>`;

  return {
    svg,
    nodeCount: graph.nodes.length,
    edgeCount: edgePaths.length,
    skippedEdges,
    bounds,
  };
}
