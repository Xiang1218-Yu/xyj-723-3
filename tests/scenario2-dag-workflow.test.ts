/**
 * 测试场景2：DAG工作流编辑器连线渲染和SVG导出
 *
 * 业务场景：测试 DAG 工作流编辑器在节点数量超过20个时的连线渲染
 * 和 SVG 导出功能，验证是否支持 50 个节点的正常渲染和导出。
 *
 * 测试覆盖：
 * - 节点创建函数 createNode 各种类型
 * - 贝塞尔曲线路径计算 getBezierPath
 * - 节点高度计算 calculateNodeHeight
 * - 端口Y坐标计算 getPortY
 * - 大规模节点（20+，50个）渲染性能
 * - SVG导出序列化功能
 */
import { createNode, generateId } from '../src/components/DAGCanvas/DAGCanvas';
import {
  NODE_WIDTH,
  calculateNodeHeight,
  getPortY,
} from '../src/components/DAGCanvas/DAGNode';
import type { WorkflowNode, WorkflowEdge, WorkflowGraph } from '../shared/types';

/**
 * 重新实现 getBezierPath 用于测试（与DAGCanvas中逻辑一致）
 * 该函数在组件内部未导出，但逻辑可以独立测试
 */
function getBezierPath(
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
 * 生成大规模DAG图用于性能测试
 * @param nodeCount 节点数量
 * @param edgeDensity 连线密度 0-1
 */
function generateLargeGraph(nodeCount: number, edgeDensity: number = 0.3): WorkflowGraph {
  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];

  // 创建节点
  for (let i = 0; i < nodeCount; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const node = createNode(
      i === 0 ? 'input' : i === nodeCount - 1 ? 'output' : 'tool',
      { x: col * 280, y: row * 120 },
      i !== 0 && i !== nodeCount - 1 ? 'bwa' : undefined
    );
    nodes.push(node);
  }

  // 创建连线（模拟DAG拓扑）
  for (let i = 0; i < nodeCount - 1; i++) {
    // 每个节点连接到下一个节点
    edges.push({
      id: `edge_seq_${i}`,
      source: nodes[i].id,
      target: nodes[i + 1].id,
      sourcePort: 'out-1',
      targetPort: 'in-1',
    });

    // 随机添加跨层连线
    if (Math.random() < edgeDensity && i + 2 < nodeCount) {
      edges.push({
        id: `edge_cross_${i}_${i + 2}`,
        source: nodes[i].id,
        target: nodes[i + 2].id,
        sourcePort: 'out-1',
        targetPort: 'in-1',
      });
    }
  }

  return { nodes, edges };
}

/**
 * 将DAG图序列化为SVG字符串（模拟导出功能）
 * 这模拟了编辑器的SVG导出核心逻辑
 */
function exportGraphToSVG(graph: WorkflowGraph): string {
  const padding = 50;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  // 计算边界
  graph.nodes.forEach(node => {
    const height = calculateNodeHeight(node);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, node.position.y + height);
  });

  const width = maxX - minX + padding * 2;
  const height = maxY - minY + padding * 2;

  let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  svg += `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX - padding} ${minY - padding} ${width} ${height}">\n`;
  svg += `  <defs>\n`;
  svg += `    <marker id="arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">\n`;
  svg += `      <polygon points="0 0, 10 3.5, 0 7" fill="#64748b"/>\n`;
  svg += `    </marker>\n`;
  svg += `  </defs>\n`;

  // 渲染连线
  graph.edges.forEach(edge => {
    const sourceNode = graph.nodes.find(n => n.id === edge.source);
    const targetNode = graph.nodes.find(n => n.id === edge.target);
    if (!sourceNode || !targetNode) return;

    const sourceHeight = calculateNodeHeight(sourceNode);
    const targetHeight = calculateNodeHeight(targetNode);
    const sourcePortIdx = sourceNode.outputPorts.findIndex(p => p.id === edge.sourcePort);
    const targetPortIdx = targetNode.inputPorts.findIndex(p => p.id === edge.targetPort);

    const sourceY = sourceNode.position.y + getPortY(sourcePortIdx, sourceNode.outputPorts.length, sourceHeight);
    const targetY = targetNode.position.y + getPortY(targetPortIdx, targetNode.inputPorts.length, targetHeight);
    const sourceX = sourceNode.position.x + NODE_WIDTH;
    const targetX = targetNode.position.x;

    const path = getBezierPath(sourceX, sourceY, targetX, targetY);
    svg += `  <path d="${path}" stroke="#475569" stroke-width="2" fill="none" marker-end="url(#arrow)"/>\n`;
  });

  // 渲染节点
  graph.nodes.forEach(node => {
    const nodeHeight = calculateNodeHeight(node);
    const x = node.position.x;
    const y = node.position.y;

    svg += `  <g transform="translate(${x},${y})">\n`;
    svg += `    <rect width="${NODE_WIDTH}" height="${nodeHeight}" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1"/>\n`;
    svg += `    <text x="12" y="25" fill="#ffffff" font-size="12" font-family="sans-serif">${node.label}</text>\n`;
    svg += `  </g>\n`;
  });

  svg += `</svg>`;
  return svg;
}

describe('场景2：DAG工作流编辑器节点和连线', () => {
  describe('节点创建：createNode', () => {
    test('应正确创建输入节点', () => {
      const node = createNode('input', { x: 100, y: 200 });
      expect(node.type).toBe('input');
      expect(node.label).toBe('输入样本');
      expect(node.position).toEqual({ x: 100, y: 200 });
      expect(node.inputPorts).toHaveLength(0);
      expect(node.outputPorts).toHaveLength(1);
      expect(node.outputPorts[0].label).toBe('数据');
    });

    test('应正确创建输出节点', () => {
      const node = createNode('output', { x: 500, y: 200 });
      expect(node.type).toBe('output');
      expect(node.label).toBe('输出结果');
      expect(node.inputPorts).toHaveLength(1);
      expect(node.outputPorts).toHaveLength(0);
    });

    test('应正确创建工具节点并加载工具参数', () => {
      const node = createNode('tool', { x: 200, y: 200 }, 'bwa');
      expect(node.type).toBe('tool');
      expect(node.toolId).toBe('bwa');
      expect(node.label).toBe('BWA');
      expect(node.parameters).toBeDefined();
      expect(node.inputPorts).toHaveLength(1);
      expect(node.outputPorts).toHaveLength(1);
    });

    test('应正确创建条件分支节点', () => {
      const node = createNode('branch', { x: 300, y: 200 });
      expect(node.type).toBe('branch');
      expect(node.label).toBe('条件分支');
      expect(node.branchConditions).toHaveLength(2);
      expect(node.outputPorts).toHaveLength(2);
      expect(node.outputPorts[0].label).toBe('分支 1');
      expect(node.outputPorts[1].label).toBe('分支 2');
    });

    test('应正确创建合并节点', () => {
      const node = createNode('merge', { x: 400, y: 200 });
      expect(node.type).toBe('merge');
      expect(node.label).toBe('数据合并');
      expect(node.inputPorts).toHaveLength(2);
      expect(node.outputPorts).toHaveLength(1);
    });

    test('每个节点ID应唯一', () => {
      const ids = new Set<string>();
      for (let i = 0; i < 100; i++) {
        const node = createNode('tool', { x: i * 10, y: i * 10 }, 'bwa');
        expect(ids.has(node.id)).toBe(false);
        ids.add(node.id);
      }
      expect(ids.size).toBe(100);
    });
  });

  describe('ID生成：generateId', () => {
    test('应生成带前缀的唯一ID', () => {
      const id1 = generateId('node');
      const id2 = generateId('edge');
      expect(id1.startsWith('node_')).toBe(true);
      expect(id2.startsWith('edge_')).toBe(true);
      expect(id1).not.toBe(id2);
    });
  });

  describe('节点尺寸计算', () => {
    test('calculateNodeHeight 应根据端口数计算高度', () => {
      const simpleNode = createNode('input', { x: 0, y: 0 });
      const height1 = calculateNodeHeight(simpleNode);
      expect(height1).toBeGreaterThan(0);

      // branch节点有更多端口，应该更高
      const branchNode = createNode('branch', { x: 0, y: 0 });
      const height2 = calculateNodeHeight(branchNode);
      expect(height2).toBeGreaterThanOrEqual(height1);
    });

    test('getPortY 应正确计算端口Y坐标', () => {
      // 单端口时应在中间
      const y1 = getPortY(0, 1, 100);
      expect(y1).toBe(50);

      // 双端口时应垂直分布
      const y0 = getPortY(0, 2, 100);
      const y1_2 = getPortY(1, 2, 100);
      expect(y0).toBeLessThan(y1_2);
    });
  });

  describe('贝塞尔曲线路径计算', () => {
    test('应生成有效的SVG路径字符串', () => {
      const path = getBezierPath(200, 100, 400, 100);
      expect(path).toMatch(/^M [\d.]+ [\d.]+ C [\d.]+ [\d.]+, [\d.]+ [\d.]+, [\d.]+ [\d.]+$/);
    });

    test('水平连线的控制点偏移应不小于50', () => {
      const path = getBezierPath(200, 50, 250, 50); // dx=50
      // controlOffset = max(50, 50*0.5) = 50
      expect(path).toContain('C 250 50');
    });

    test('长距离连线应有更大的控制点偏移', () => {
      const shortPath = getBezierPath(200, 100, 400, 100);
      const longPath = getBezierPath(200, 100, 800, 100);
      // 长距离连线的控制点偏移应该更大
      expect(longPath).not.toBe(shortPath);
    });

    test('垂直连线应保持合理形状', () => {
      const path = getBezierPath(200, 100, 200, 500);
      expect(path.startsWith('M 200 100')).toBe(true);
      expect(path.endsWith('200 500')).toBe(true);
    });
  });
});

describe('场景2性能测试：大规模节点渲染和SVG导出', () => {
  describe('超过20个节点的连线渲染', () => {
    test('20个节点的图应正确生成所有连线路径', () => {
      const graph = generateLargeGraph(20, 0.3);
      expect(graph.nodes).toHaveLength(20);
      expect(graph.edges.length).toBeGreaterThanOrEqual(19); // 至少顺序连线

      // 计算每条连线的路径
      const start = performance.now();
      let pathCount = 0;
      graph.edges.forEach(edge => {
        const sourceNode = graph.nodes.find(n => n.id === edge.source);
        const targetNode = graph.nodes.find(n => n.id === edge.target);
        if (sourceNode && targetNode) {
          const sourceH = calculateNodeHeight(sourceNode);
          const targetH = calculateNodeHeight(targetNode);
          const sIdx = sourceNode.outputPorts.findIndex(p => p.id === edge.sourcePort);
          const tIdx = targetNode.inputPorts.findIndex(p => p.id === edge.targetPort);
          const sY = sourceNode.position.y + getPortY(sIdx, sourceNode.outputPorts.length, sourceH);
          const tY = targetNode.position.y + getPortY(tIdx, targetNode.inputPorts.length, targetH);
          getBezierPath(sourceNode.position.x + NODE_WIDTH, sY, targetNode.position.x, tY);
          pathCount++;
        }
      });
      const duration = performance.now() - start;

      expect(pathCount).toBe(graph.edges.length);
      expect(duration).toBeLessThan(50);
      console.log(`[性能] 20节点连线渲染耗时: ${duration.toFixed(2)}ms, 连线数: ${pathCount}`);
    });
  });

  describe('50个节点的渲染和导出', () => {
    test('50个节点应正常完成SVG导出', () => {
      const graph = generateLargeGraph(50, 0.2);
      expect(graph.nodes).toHaveLength(50);

      const start = performance.now();
      const svg = exportGraphToSVG(graph);
      const duration = performance.now() - start;

      // 验证SVG格式正确
      expect(svg).toContain('<?xml version="1.0"');
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
      expect(svg).toContain('<path');
      expect(svg).toContain('<rect');

      // 50个节点都应在SVG中
      const rectMatches = svg.match(/<rect/g);
      expect(rectMatches?.length).toBe(50);

      // 连线数量
      const pathMatches = svg.match(/<path/g);
      expect(pathMatches?.length).toBeGreaterThanOrEqual(49);

      // 性能要求：50节点导出应在合理时间内完成
      expect(duration).toBeLessThan(200);
      console.log(`[性能] 50节点SVG导出耗时: ${duration.toFixed(2)}ms`);
      console.log(`[导出] SVG大小: ${(svg.length / 1024).toFixed(2)}KB`);
    });

    test('50个节点DAG拓扑结构应正确无环', () => {
      const graph = generateLargeGraph(50, 0.3);

      // 验证所有连线的源和目标都存在
      graph.edges.forEach(edge => {
        const sourceExists = graph.nodes.some(n => n.id === edge.source);
        const targetExists = graph.nodes.some(n => n.id === edge.target);
        expect(sourceExists).toBe(true);
        expect(targetExists).toBe(true);
      });

      // 验证没有自环
      const selfLoops = graph.edges.filter(e => e.source === e.target);
      expect(selfLoops).toHaveLength(0);
    });

    test('SVG导出应包含marker箭头定义', () => {
      const graph = generateLargeGraph(10, 0.2);
      const svg = exportGraphToSVG(graph);
      expect(svg).toContain('<marker');
      expect(svg).toContain('marker-end="url(#arrow)"');
    });
  });

  describe('极端规模测试', () => {
    test('100个节点的大图应能导出（压力测试）', () => {
      const graph = generateLargeGraph(100, 0.1);
      expect(graph.nodes).toHaveLength(100);

      const start = performance.now();
      const svg = exportGraphToSVG(graph);
      const duration = performance.now() - start;

      expect(svg).toContain('</svg>');
      const rectCount = (svg.match(/<rect/g) || []).length;
      expect(rectCount).toBe(100);

      console.log(`[压力测试] 100节点导出耗时: ${duration.toFixed(2)}ms, SVG大小: ${(svg.length / 1024).toFixed(2)}KB`);
    });
  });
});
