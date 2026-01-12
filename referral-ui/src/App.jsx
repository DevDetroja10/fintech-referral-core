import { useState, useCallback } from 'react';
import ReactFlow, { 
  Controls, 
  Background, 
  applyNodeChanges,
  applyEdgeChanges,
  MiniMap
} from 'reactflow';
import 'reactflow/dist/style.css';

// --- 1. DATA: The Rule ---
const initialRule = {
  id: "rule_101",
  name: "Paid User Referral Bonus",
  trigger: "User Event: Subscription",
  conditions: [
    { field: "referrer.isPaid", operator: "EQUALS", value: true }
  ],
  action: {
    type: "ISSUE_VOUCHER",
    details: "Reward ₹500 Voucher"
  }
};

// --- 2. LOGIC: Graph Generation ---
const generateGraph = (rule) => {
  const nodes = [];
  const edges = [];
  let yPos = 100;
  const xPos = 400; // Centered

  // NODE 1: Trigger
  nodes.push({
    id: 'trigger',
    type: 'input', 
    data: { label: `⚡ WHEN: ${rule.trigger}` },
    position: { x: xPos, y: yPos },
    style: { 
      background: '#fffbeb', 
      border: '2px solid #f59e0b', 
      borderRadius: '8px',
      fontWeight: 'bold',
      width: 250,
      color: '#1e293b'
    }
  });
  yPos += 150;

  // NODE 2: Condition
  rule.conditions.forEach((cond, index) => {
    const id = `cond-${index}`;
    nodes.push({
      id: id,
      data: { label: `❓ IF ${cond.field} ${cond.operator} ${cond.value}` },
      position: { x: xPos, y: yPos },
      style: { 
        background: '#eff6ff', 
        border: '2px solid #3b82f6', 
        borderRadius: '8px',
        width: 250,
        color: '#1e293b'
      }
    });

    const prevId = index === 0 ? 'trigger' : `cond-${index - 1}`;
    
    edges.push({ 
      id: `e-${prevId}-${id}`, 
      source: prevId, 
      target: id, 
      animated: true,
      label: 'CHECK', 
      style: { stroke: '#94a3b8' },
      labelStyle: { fill: '#e2e8f0', fontWeight: 700 } 
    });
    
    yPos += 150;
  });

  // NODE 3: Action
  nodes.push({
    id: 'action',
    type: 'output', 
    data: { label: `🎁 THEN: ${rule.action.details}` },
    position: { x: xPos, y: yPos },
    style: { 
      background: '#f0fdf4', 
      border: '2px solid #22c55e', 
      borderRadius: '8px',
      fontWeight: 'bold',
      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
      width: 250,
      color: '#1e293b'
    }
  });

  const lastCondId = `cond-${rule.conditions.length - 1}`;
  edges.push({ 
    id: `e-${lastCondId}-action`, 
    source: lastCondId, 
    target: 'action', 
    animated: true,
    label: 'TRUE', 
    labelStyle: { fill: '#22c55e', fontWeight: 700 }, 
    style: { stroke: '#22c55e', strokeWidth: 2 }
  });

  return { nodes, edges };
};

// --- 3. UI COMPONENTS: Sidebar ---
const SidebarItem = ({ color, label, icon }) => (
  <div style={{
    padding: '12px',
    marginBottom: '10px',
    background: '#334155', 
    border: `1px solid ${color}`,
    borderLeft: `5px solid ${color}`,
    borderRadius: '4px',
    cursor: 'grab',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    color: '#e2e8f0' 
  }}>
    <span>{icon}</span> {label}
  </div>
);

// --- 4. MAIN COMPONENT ---
export default function App() {
  const graphData = generateGraph(initialRule);
  const [nodes, setNodes] = useState(graphData.nodes);
  const [edges, setEdges] = useState(graphData.edges);

  const onNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange = useCallback(
    (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', background: '#0f172a' }}>
      
      {/* CSS Override for Controls Visibility */}
      <style>
        {`
          .react-flow__controls {
            background-color: #1e293b !important;
            border: 1px solid #334155 !important;
            box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.3) !important;
          }
          .react-flow__controls-button {
            background-color: #1e293b !important;
            border-bottom: 1px solid #334155 !important;
            fill: #e2e8f0 !important; /* Makes the icons white */
          }
          .react-flow__controls-button:hover {
            background-color: #334155 !important;
          }
          .react-flow__controls-button svg {
            fill: #e2e8f0 !important;
            max-width: 14px;
            max-height: 14px;
          }
        `}
      </style>

      {/* LEFT SIDEBAR */}
      <div style={{
        width: '250px',
        background: '#1e293b', 
        borderRight: '1px solid #334155', 
        padding: '20px',
        color: '#e2e8f0' 
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '18px', color: '#e2e8f0' }}>Flow Components</h3>
        <p style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '20px' }}>
          Drag these to the canvas (Mockup)
        </p>
        
        <SidebarItem color="#f59e0b" label="Trigger" icon="⚡" />
        <SidebarItem color="#3b82f6" label="Condition" icon="❓" />
        <SidebarItem color="#22c55e" label="Action" icon="🎁" />
        
        <div style={{ marginTop: '40px', padding: '15px', background: '#334155', borderRadius: '8px', fontSize: '12px', color: '#e2e8f0' }}>
          <strong>Current Rule:</strong><br/>
          {initialRule.name}
        </div>
      </div>

      {/* RIGHT CANVAS */}
      <div style={{ flex: 1 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
        >
          <Background color="#334155" gap={16} /> 
          
          {/* Controls will now use the CSS styles defined above */}
          <Controls />
          
          <MiniMap 
            style={{ height: 120, background: '#1e293b', border: '1px solid #334155' }} 
            nodeColor={(n) => {
              if (n.type === 'input') return '#f59e0b';
              if (n.type === 'output') return '#22c55e';
              return '#3b82f6';
            }} 
            maskColor="rgba(15, 23, 42, 0.6)" // Darker mask for mini-map
            zoomable 
            pannable 
          />
        </ReactFlow>
      </div>
    </div>
  );
}