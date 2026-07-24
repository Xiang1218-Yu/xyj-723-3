import {
  exportGraphToSvg,
  computeEdgePath,
  computeGraphBounds,
  calculateNodeHeight,
  getBezierPath,
  NODE_WIDTH,
} from '@/utils/dagExport';
import type { WorkflowGraph, WorkflowNode, WorkflowEdge } from '@shared/types';

/**
 * 场景 2：DAG 工作流编辑器在节点超过 20 个时的连线渲染与 SVG 导出
 *
 * 业务背景：工作流编辑器允许用户拖拽大量分析节点并连线。本测试验证：
 *   - 节点数超过 20 时，所有连线仍能计算出正确的贝塞尔路径；
 *   - 支持 50 个节点的整图渲染与 SVG 导出，导出结果包含全部节点与连线；
 *   - 非法连线（缺失节点/端口）被安全跳过，不破坏导出。
 */

/** 生成一个带默认输入/输出端口的工具节点 */
function makeToolNode(id: string, x: number, y: number): WorkflowNode {
  return {
    id,
    type: 'tool',
    label: `工具 ${id}`,
    position: { x, y },
    inputPorts: [{ id: 'in-1', label: '输入' }],
    outputPorts: [{ id: 'out-1', label: '输出' }],
  };
}

/**
 * 构造一条 n 个节点的链式工作流：node_0 -> node_1 -> ... -> node_{n-1}
 * 节点按网格排布，避免坐标重叠。
 */
function buildChainGraph(n: number): WorkflowGraph {
  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];
  const perRow = 5;
  for (let i = 0; i < n; i++) {
    const x = (i % perRow) * 260;
    const y = Math.floor(i / perRow) * 160;
    nodes.push(makeToolNode(`node_${i}`, x, y));
    if (i > 0) {
      edges.push({
        id: `edge_${i}`,
        source: `node_${i - 1}`,
        target: `node_${i}`,
        sourcePort: 'out-1',
        targetPort: 'in-1',
      });
    }
  }
  return { nodes, edges };
}

describe('场景2: DAG 连线渲染与 SVG 导出', () => {
  describe('连线路径计算 (computeEdgePath)', () => {
    it('相邻两节点应生成有效的贝塞尔路径（M...C...）', () => {
      const graph = buildChainGraph(2);
      const path = computeEdgePath(graph, graph.edges[0]);
      expect(path).not.toBeNull();
      expect(path!.startsWith('M ')).toBe(true);
      expect(path).toContain(' C ');
    });

    it('源/目标节点不存在时应返回 null', () => {
      const graph = buildChainGraph(2);
      const badEdge: WorkflowEdge = {
        id: 'bad',
        source: 'ghost',
        target: 'node_1',
        sourcePort: 'out-1',
        targetPort: 'in-1',
      };
      expect(computeEdgePath(graph, badEdge)).toBeNull();
    });

    it('端口 id 不存在时应返回 null', () => {
      const graph = buildChainGraph(2);
      const badEdge: WorkflowEdge = {
        id: 'bad',
        source: 'node_0',
        target: 'node_1',
        sourcePort: 'out-404',
        targetPort: 'in-1',
      };
      expect(computeEdgePath(graph, badEdge)).toBeNull();
    });

    it('getBezierPath 的控制点偏移不应小于最小值 50', () => {
      // 两点水平距离很小时，控制偏移应被夹到 50
      const path = getBezierPath(0, 0, 10, 0);
      expect(path).toContain('C 50 0');
    });
  });

  describe('节点数超过 20 个', () => {
    it('21 个节点的链式图应为每条连线都生成合法路径', () => {
      const graph = buildChainGraph(21);
      expect(graph.nodes.length).toBeGreaterThan(20);
      expect(graph.edges).toHaveLength(20);

      const invalid = graph.edges.filter((e) => computeEdgePath(graph, e) === null);
      expect(invalid).toHaveLength(0);
    });
  });

  describe('50 个节点的渲染与导出', () => {
    it('应导出包含全部 50 个节点与 49 条连线的 SVG', () => {
      const graph = buildChainGraph(50);
      const result = exportGraphToSvg(graph);

      expect(result.nodeCount).toBe(50);
      expect(result.edgeCount).toBe(49);
      expect(result.skippedEdges).toBe(0);

      // SVG 根标签与命名空间正确
      expect(result.svg.startsWith('<svg')).toBe(true);
      expect(result.svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(result.svg.trim().endsWith('</svg>')).toBe(true);

      // 每个节点都以 data-node-id 出现在导出结果中
      for (const node of graph.nodes) {
        expect(result.svg).toContain(`data-node-id="${node.id}"`);
      }

      // 连线路径数量与节点矩形数量匹配
      const pathCount = (result.svg.match(/<path /g) || []).length;
      expect(pathCount).toBe(49);
      const nodeGroupCount = (result.svg.match(/class="dag-node"/g) || []).length;
      expect(nodeGroupCount).toBe(50);
    });

    it('导出画布尺寸应能容纳所有节点（含留白）', () => {
      const graph = buildChainGraph(50);
      const bounds = computeGraphBounds(graph);

      // 计算所有节点的实际最大边界
      let maxRight = -Infinity;
      let maxBottom = -Infinity;
      for (const node of graph.nodes) {
        maxRight = Math.max(maxRight, node.position.x + NODE_WIDTH);
        maxBottom = Math.max(maxBottom, node.position.y + calculateNodeHeight(node));
      }

      expect(bounds.minX + bounds.width).toBeGreaterThanOrEqual(maxRight);
      expect(bounds.minY + bounds.height).toBeGreaterThanOrEqual(maxBottom);
    });

    it('导出性能：50 个节点应在合理时间内完成', () => {
      const graph = buildChainGraph(50);
      const start = Date.now();
      exportGraphToSvg(graph);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(500);
    });
  });

  describe('健壮性', () => {
    it('包含非法连线时应跳过并计入 skippedEdges，仍导出合法部分', () => {
      const graph = buildChainGraph(3);
      graph.edges.push({
        id: 'edge_bad',
        source: 'node_0',
        target: 'ghost',
        sourcePort: 'out-1',
        targetPort: 'in-1',
      });

      const result = exportGraphToSvg(graph);
      expect(result.skippedEdges).toBe(1);
      expect(result.edgeCount).toBe(2); // 原本 2 条合法连线
    });

    it('空图应导出带默认留白尺寸的合法 SVG', () => {
      const result = exportGraphToSvg({ nodes: [], edges: [] });
      expect(result.nodeCount).toBe(0);
      expect(result.svg).toContain('<svg');
      expect(result.bounds.width).toBeGreaterThan(0);
    });

    it('节点标签中的特殊字符应被 XML 转义', () => {
      const graph: WorkflowGraph = {
        nodes: [{ ...makeToolNode('n1', 0, 0), label: 'A & B <tool>' }],
        edges: [],
      };
      const result = exportGraphToSvg(graph);
      expect(result.svg).toContain('A &amp; B &lt;tool&gt;');
    });
  });
});
