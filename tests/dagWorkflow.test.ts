/**
 * DAG 工作流编辑器测试
 * 
 * 测试场景：
 * 1. 节点数量超过20个时的连线渲染功能
 * 2. SVG导出功能
 * 3. 验证是否支持50个节点的正常渲染和导出
 * 4. 贝塞尔曲线路径计算
 * 5. 节点高度和端口位置计算
 */
import {
  calculateNodeHeight,
  getPortY,
  generateId,
  getBezierPath,
  getEdgePath,
  exportGraphToSVG,
  validateGraph,
  NODE_WIDTH,
  NODE_HEADER_HEIGHT,
} from '../src/utils/dagUtils';
import { createNode } from '../src/components/DAGCanvas/DAGCanvas';
import type { WorkflowNode, WorkflowEdge, WorkflowGraph } from '@shared/types';

// ============================================================================
// 测试辅助函数
// ============================================================================

/**
 * 创建指定数量节点的测试工作流图
 * @param nodeCount 节点数量
 * @param connectAll 是否全连接
 */
function createLargeGraph(nodeCount: number, connectAll: boolean = true): WorkflowGraph {
  const nodes: WorkflowNode[] = [];
  const edges: WorkflowEdge[] = [];

  // 输入节点
  nodes.push(createNode('input', { x: 50, y: 100 }));

  // 中间工具节点
  for (let i = 0; i < nodeCount - 2; i++) {
    const tools: Array<'bwa' | 'bowtie2' | 'minimap2' | 'blastn'> = ['bwa', 'bowtie2', 'minimap2', 'blastn'];
    nodes.push(createNode(
      'tool',
      { x: 300 + Math.floor(i / 5) * 250, y: 50 + (i % 5) * 120 },
      tools[i % tools.length]
    ));
  }

  // 输出节点
  nodes.push(createNode('output', { x: 300 + Math.floor((nodeCount - 2) / 5) * 250 + 250, y: 100 }));

  // 创建连接边
  if (connectAll) {
    for (let i = 0; i < nodes.length - 1; i++) {
      edges.push({
        id: `edge_${i}`,
        source: nodes[i].id,
        target: nodes[i + 1].id,
        sourcePort: nodes[i].outputPorts[0]?.id || 'out-1',
        targetPort: nodes[i + 1].inputPorts[0]?.id || 'in-1',
      });
    }
  }

  return { nodes, edges };
}

// ============================================================================
// 测试套件：基础工具函数
// ============================================================================

describe('DAG工具函数 - generateId', () => {
  test('应该生成带有指定前缀的唯一ID', () => {
    const id1 = generateId('node');
    const id2 = generateId('node');
    const id3 = generateId('edge');

    expect(id1).toMatch(/^node_/);
    expect(id2).toMatch(/^node_/);
    expect(id3).toMatch(/^edge_/);
  });

  test('连续生成的ID应该唯一', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateId('test'));
    }
    expect(ids.size).toBe(100);
  });
});

describe('DAG工具函数 - calculateNodeHeight', () => {
  test('单端口节点应该返回基础高度', () => {
    const node = createNode('input', { x: 0, y: 0 });
    const height = calculateNodeHeight(node);
    expect(height).toBeGreaterThan(0);
    // 1个输入/输出端口时的基础高度
    expect(height).toBe(NODE_HEADER_HEIGHT + 24 + 8); // HEADER + 12*2 + 8
  });

  test('多端口节点应该根据端口数量增加高度', () => {
    // 创建分支节点（2个输出端口）
    const branchNode = createNode('branch', { x: 0, y: 0 });
    const heightBranch = calculateNodeHeight(branchNode);

    // 创建基础工具节点（1个输出端口）
    const toolNode = createNode('tool', { x: 0, y: 0 }, 'bwa');
    const heightTool = calculateNodeHeight(toolNode);

    expect(heightBranch).toBeGreaterThan(heightTool);
  });

  test('合并节点的高度应该随输入端口增加', () => {
    const mergeNode = createNode('merge', { x: 0, y: 0 });
    const height = calculateNodeHeight(mergeNode);
    // merge 默认有2个输入端口
    expect(height).toBeGreaterThan(NODE_HEADER_HEIGHT);
  });
});

describe('DAG工具函数 - getPortY', () => {
  test('单个端口应位于节点中间', () => {
    const nodeHeight = 80;
    const y = getPortY(0, 1, nodeHeight);
    expect(y).toBe(nodeHeight / 2);
  });

  test('多个端口应该均匀分布', () => {
    const nodeHeight = 100;
    const y0 = getPortY(0, 3, nodeHeight);
    const y1 = getPortY(1, 3, nodeHeight);
    const y2 = getPortY(2, 3, nodeHeight);

    // 端口间距应该一致
    expect(y1 - y0).toBe(24); // PORT_SPACING
    expect(y2 - y1).toBe(24);
  });

  test('端口位置应在节点高度允许的范围内', () => {
    const totalPorts = 5;
    const nodeHeight = calculateNodeHeight({
      id: 'test',
      type: 'tool',
      label: 'test',
      position: { x: 0, y: 0 },
      inputPorts: Array.from({ length: totalPorts }, (_, i) => ({ id: `in-${i}` })),
      outputPorts: [],
    });
    for (let i = 0; i < totalPorts; i++) {
      const y = getPortY(i, totalPorts, nodeHeight);
      expect(y).toBeGreaterThan(NODE_HEADER_HEIGHT);
      expect(y).toBeLessThan(nodeHeight + 50); // 端口位置允许一定范围
    }
  });

  test('0个端口应返回中心位置', () => {
    expect(getPortY(0, 0, 100)).toBe(50);
  });
});

describe('DAG工具函数 - getBezierPath', () => {
  test('应该生成有效的SVG贝塞尔路径', () => {
    const path = getBezierPath(0, 0, 200, 100);
    expect(path).toMatch(/^M [\d.]+ [\d.]+ C [\d.]+ [\d.]+, [\d.]+ [\d.]+, [\d.]+ [\d.]+$/);
  });

  test('水平连线应保持Y坐标不变', () => {
    const path = getBezierPath(0, 50, 300, 50);
    // 解析路径，控制点的Y应该接近50
    expect(path).toContain('50');
  });

  test('控制点偏移应随距离增加', () => {
    const shortPath = getBezierPath(0, 0, 100, 0);
    const longPath = getBezierPath(0, 0, 500, 0);
    
    // 远距离时控制点偏移更大（dx * 0.5）
    const shortMatch = shortPath.match(/C ([\d.]+)/);
    const longMatch = longPath.match(/C ([\d.]+)/);
    if (shortMatch && longMatch) {
      expect(parseFloat(longMatch[1])).toBeGreaterThan(parseFloat(shortMatch[1]));
    }
  });

  test('最小控制点偏移应为50', () => {
    const path = getBezierPath(0, 0, 10, 0); // 非常短的距离
    const match = path.match(/C ([\d.]+)/);
    if (match) {
      // Math.max(50, dx * 0.5) = Math.max(50, 5) = 50
      expect(parseFloat(match[1])).toBe(50);
    }
  });
});

// ============================================================================
// 测试套件：createNode 节点创建
// ============================================================================

describe('createNode - 节点工厂函数', () => {
  test('应该创建输入节点', () => {
    const node = createNode('input', { x: 100, y: 200 });
    expect(node.type).toBe('input');
    expect(node.label).toBe('输入样本');
    expect(node.inputPorts).toHaveLength(0);
    expect(node.outputPorts).toHaveLength(1);
    expect(node.position).toEqual({ x: 100, y: 200 });
  });

  test('应该创建输出节点', () => {
    const node = createNode('output', { x: 500, y: 200 });
    expect(node.type).toBe('output');
    expect(node.label).toBe('输出结果');
    expect(node.inputPorts).toHaveLength(1);
    expect(node.outputPorts).toHaveLength(0);
  });

  test('应该创建工具节点并加载工具配置', () => {
    const node = createNode('tool', { x: 300, y: 200 }, 'bwa');
    expect(node.type).toBe('tool');
    expect(node.toolId).toBe('bwa');
    expect(node.parameters).toBeDefined();
    expect(node.inputPorts).toHaveLength(1);
    expect(node.outputPorts).toHaveLength(1);
  });

  test('应该创建分支节点', () => {
    const node = createNode('branch', { x: 300, y: 200 });
    expect(node.type).toBe('branch');
    expect(node.label).toBe('条件分支');
    expect(node.outputPorts).toHaveLength(2);
    expect(node.branchConditions).toEqual(['条件 A', '条件 B']);
  });

  test('应该创建合并节点', () => {
    const node = createNode('merge', { x: 300, y: 200 });
    expect(node.type).toBe('merge');
    expect(node.label).toBe('数据合并');
    expect(node.inputPorts).toHaveLength(2);
    expect(node.outputPorts).toHaveLength(1);
  });

  test('节点ID应该唯一', () => {
    const nodes = Array.from({ length: 50 }, () => createNode('tool', { x: 0, y: 0 }, 'bwa'));
    const ids = new Set(nodes.map(n => n.id));
    expect(ids.size).toBe(50);
  });
});

// ============================================================================
// 测试套件：getEdgePath 连线路径计算
// ============================================================================

describe('getEdgePath - 节点连线路径计算', () => {
  test('应该返回两个已连接节点之间的有效路径', () => {
    const source = createNode('tool', { x: 100, y: 100 }, 'bwa');
    const target = createNode('tool', { x: 400, y: 100 }, 'bowtie2');
    
    const edge: WorkflowEdge = {
      id: 'e1',
      source: source.id,
      target: target.id,
      sourcePort: 'out-1',
      targetPort: 'in-1',
    };

    const path = getEdgePath(edge, [source, target]);
    expect(path).toBeTruthy();
    expect(path).toMatch(/^M/);
    expect(path).toContain('C');
  });

  test('当源节点不存在时应返回空字符串', () => {
    const target = createNode('tool', { x: 400, y: 100 }, 'bowtie2');
    const edge: WorkflowEdge = {
      id: 'e1',
      source: 'nonexistent',
      target: target.id,
      sourcePort: 'out-1',
      targetPort: 'in-1',
    };

    const path = getEdgePath(edge, [target]);
    expect(path).toBe('');
  });

  test('当目标节点不存在时应返回空字符串', () => {
    const source = createNode('tool', { x: 100, y: 100 }, 'bwa');
    const edge: WorkflowEdge = {
      id: 'e1',
      source: source.id,
      target: 'nonexistent',
      sourcePort: 'out-1',
      targetPort: 'in-1',
    };

    const path = getEdgePath(edge, [source]);
    expect(path).toBe('');
  });
});

// ============================================================================
// 测试套件：20+节点渲染测试
// ============================================================================

describe('DAG大规模节点渲染 - 20个以上节点', () => {
  test('20个节点时所有连线路径应正确计算', () => {
    const graph = createLargeGraph(20);
    expect(graph.nodes).toHaveLength(20);

    // 验证每条边都能产生有效路径
    graph.edges.forEach(edge => {
      const path = getEdgePath(edge, graph.nodes);
      expect(path).toBeTruthy();
      expect(path.length).toBeGreaterThan(10);
    });
  });

  test('20个节点渲染性能测试 (<50ms)', () => {
    const graph = createLargeGraph(20);
    
    const startTime = performance.now();
    // 模拟渲染时需要执行的所有计算
    graph.nodes.forEach(node => calculateNodeHeight(node));
    graph.edges.forEach(edge => getEdgePath(edge, graph.nodes));
    const endTime = performance.now();
    
    expect(endTime - startTime).toBeLessThan(50);
  });

  test('20个节点时节点坐标不应重叠（网格布局）', () => {
    const graph = createLargeGraph(20);
    const positions = new Set<string>();
    
    graph.nodes.forEach(node => {
      const key = `${node.position.x},${node.position.y}`;
      // 允许相同行/列但不完全重叠
      positions.add(key);
    });
    
    // 注意：createLargeGraph是按网格布局的，所以应该有一定数量的唯一位置
    expect(positions.size).toBeGreaterThan(10);
  });
});

// ============================================================================
// 测试套件：50节点极限渲染测试
// ============================================================================

describe('DAG大规模节点渲染 - 50个节点极限测试', () => {
  let graph50: WorkflowGraph;

  beforeAll(() => {
    graph50 = createLargeGraph(50);
  });

  test('50个节点应全部成功创建', () => {
    expect(graph50.nodes).toHaveLength(50);
    // 验证每个节点都有有效ID
    graph50.nodes.forEach(node => {
      expect(node.id).toBeTruthy();
      expect(node.type).toBeTruthy();
    });
  });

  test('50个节点时所有节点高度应正确计算', () => {
    graph50.nodes.forEach(node => {
      const h = calculateNodeHeight(node);
      expect(h).toBeGreaterThanOrEqual(NODE_HEADER_HEIGHT);
      expect(h).toBeLessThan(500); // 合理上限
    });
  });

  test('50个节点时所有边应能正确计算路径', () => {
    graph50.edges.forEach(edge => {
      const path = getEdgePath(edge, graph50.nodes);
      expect(path).toBeTruthy();
      // 贝塞尔路径格式验证
      expect(path).toMatch(/^M .+ C .+ .+, .+ .+, .+ .+$/);
    });
  });

  test('50个节点渲染性能测试 (<200ms)', () => {
    const startTime = performance.now();
    
    // 完整渲染计算流程
    const nodeHeights = graph50.nodes.map(n => calculateNodeHeight(n));
    const edgePaths = graph50.edges.map(e => getEdgePath(e, graph50.nodes));
    const svg = exportGraphToSVG(graph50);
    
    const endTime = performance.now();
    
    expect(nodeHeights).toHaveLength(50);
    expect(edgePaths).toHaveLength(49); // 线性连接
    expect(svg.length).toBeGreaterThan(1000);
    expect(endTime - startTime).toBeLessThan(200);
  });
});

// ============================================================================
// 测试套件：SVG导出功能
// ============================================================================

describe('SVG导出功能', () => {
  test('空工作流应导出有效的SVG', () => {
    const svg = exportGraphToSVG({ nodes: [], edges: [] });
    expect(svg).toContain('<svg');
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('</svg>');
  });

  test('简单工作流SVG导出应包含所有节点和边', () => {
    const input = createNode('input', { x: 50, y: 100 });
    const tool = createNode('tool', { x: 300, y: 100 }, 'bwa');
    const output = createNode('output', { x: 550, y: 100 });

    const graph: WorkflowGraph = {
      nodes: [input, tool, output],
      edges: [
        { id: 'e1', source: input.id, target: tool.id, sourcePort: 'out-1', targetPort: 'in-1' },
        { id: 'e2', source: tool.id, target: output.id, sourcePort: 'out-1', targetPort: 'in-1' },
      ],
    };

    const svg = exportGraphToSVG(graph);

    // 验证SVG结构
    expect(svg).toContain('<?xml version="1.0"');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    
    // 应包含路径元素（边）
    expect(svg).toContain('<path');
    
    // 应包含矩形元素（节点）
    expect(svg).toContain('<rect');
    
    // 应包含文本元素（节点标签）
    expect(svg).toContain('<text');
    expect(svg).toContain('输入样本');
    expect(svg).toContain('输出结果');
  });

  test('SVG导出应包含箭头标记定义', () => {
    const graph = createLargeGraph(5);
    const svg = exportGraphToSVG(graph);
    
    expect(svg).toContain('<defs>');
    expect(svg).toContain('arrowhead');
    expect(svg).toContain('<polygon');
    expect(svg).toContain('marker-end=');
  });

  test('50个节点SVG导出性能测试 (<500ms)', () => {
    const graph = createLargeGraph(50);
    
    const startTime = performance.now();
    const svg = exportGraphToSVG(graph);
    const endTime = performance.now();
    
    expect(endTime - startTime).toBeLessThan(500);
    expect(svg.length).toBeGreaterThan(5000); // 50个节点应产生较大SVG
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  test('导出的SVG应支持选中状态高亮', () => {
    const graph = createLargeGraph(3);
    const selectedNode = graph.nodes[1];
    const selectedEdge = graph.edges[0];

    const svg = exportGraphToSVG(graph, {
      selectedNodeId: selectedNode.id,
      selectedEdgeId: selectedEdge.id,
    });

    // 选中的边应该使用选中颜色
    expect(svg).toContain('#14b8a6');
  });

  test('SVG导出应正确转义特殊字符', () => {
    const node = createNode('tool', { x: 0, y: 0 }, 'bwa');
    node.label = '测试&<>"工具';
    
    const graph: WorkflowGraph = { nodes: [node], edges: [] };
    const svg = exportGraphToSVG(graph);
    
    // XML特殊字符应被转义
    expect(svg).not.toContain('&<');
    expect(svg).toContain('&amp;');
    expect(svg).toContain('&lt;');
    expect(svg).toContain('&gt;');
  });
});

// ============================================================================
// 测试套件：图验证功能
// ============================================================================

describe('工作流图验证 - validateGraph', () => {
  test('合法工作流应通过验证', () => {
    const graph = createLargeGraph(5);
    const result = validateGraph(graph);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('引用不存在节点的边应报错', () => {
    const node = createNode('input', { x: 0, y: 0 });
    const graph: WorkflowGraph = {
      nodes: [node],
      edges: [{
        id: 'bad_edge',
        source: node.id,
        target: 'nonexistent',
        sourcePort: 'out-1',
        targetPort: 'in-1',
      }],
    };

    const result = validateGraph(graph);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some(e => e.includes('nonexistent'))).toBe(true);
  });

  test('重复节点ID应报错', () => {
    const node1 = createNode('input', { x: 0, y: 0 });
    const node2 = createNode('output', { x: 200, y: 0 });
    node2.id = node1.id; // 强制重复ID

    const graph: WorkflowGraph = { nodes: [node1, node2], edges: [] };
    const result = validateGraph(graph);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('重复'))).toBe(true);
  });

  test('缺少输入/输出节点应产生警告', () => {
    const tool = createNode('tool', { x: 0, y: 0 }, 'bwa');
    const graph: WorkflowGraph = { nodes: [tool], edges: [] };
    const result = validateGraph(graph);
    
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.warnings.some(w => w.includes('输入'))).toBe(true);
    expect(result.warnings.some(w => w.includes('输出'))).toBe(true);
  });

  test('孤立节点应产生警告', () => {
    const input = createNode('input', { x: 0, y: 0 });
    const orphan = createNode('tool', { x: 300, y: 0 }, 'bwa');
    const output = createNode('output', { x: 600, y: 0 });
    
    const graph: WorkflowGraph = {
      nodes: [input, orphan, output],
      edges: [
        { id: 'e1', source: input.id, target: output.id, sourcePort: 'out-1', targetPort: 'in-1' },
      ],
    };

    const result = validateGraph(graph);
    expect(result.warnings.some(w => w.includes('orphan') || w.includes('没有任何连接'))).toBe(true);
  });
});

// ============================================================================
// 测试套件：复杂DAG结构测试
// ============================================================================

describe('复杂DAG结构渲染', () => {
  test('分支合并结构应正确渲染', () => {
    const input = createNode('input', { x: 50, y: 200 });
    const branch = createNode('branch', { x: 300, y: 200 });
    const tool1 = createNode('tool', { x: 550, y: 100 }, 'bwa');
    const tool2 = createNode('tool', { x: 550, y: 300 }, 'bowtie2');
    const merge = createNode('merge', { x: 800, y: 200 });
    const output = createNode('output', { x: 1050, y: 200 });

    const graph: WorkflowGraph = {
      nodes: [input, branch, tool1, tool2, merge, output],
      edges: [
        { id: 'e1', source: input.id, target: branch.id, sourcePort: 'out-1', targetPort: 'in-1' },
        { id: 'e2', source: branch.id, target: tool1.id, sourcePort: 'out-1', targetPort: 'in-1' },
        { id: 'e3', source: branch.id, target: tool2.id, sourcePort: 'out-2', targetPort: 'in-1' },
        { id: 'e4', source: tool1.id, target: merge.id, sourcePort: 'out-1', targetPort: 'in-1' },
        { id: 'e5', source: tool2.id, target: merge.id, sourcePort: 'out-1', targetPort: 'in-2' },
        { id: 'e6', source: merge.id, target: output.id, sourcePort: 'out-1', targetPort: 'in-1' },
      ],
    };

    // 验证所有路径计算正确
    graph.edges.forEach(edge => {
      const path = getEdgePath(edge, graph.nodes);
      expect(path).toBeTruthy();
    });

    // 验证SVG导出成功
    const svg = exportGraphToSVG(graph);
    expect(svg).toContain('<svg');
    expect(svg).toContain('条件分支');
    expect(svg).toContain('数据合并');
  });

  test('节点宽度常量应与设计一致', () => {
    expect(NODE_WIDTH).toBe(200);
    expect(NODE_HEADER_HEIGHT).toBe(40);
  });
});
