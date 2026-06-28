import React from 'react';
import { Agent } from '../types';
import { motion } from 'motion/react';

interface AgentGraphProps {
  agents: Agent[];
  activeAgentId?: string;
  isOrchestrating: boolean;
  currentStepIndex: number;
}

export const AgentGraph: React.FC<AgentGraphProps> = ({ 
  agents, 
  activeAgentId, 
  isOrchestrating,
  currentStepIndex 
}) => {
  // Center coordinate of SVG
  const cx = 150;
  const cy = 150;
  const radius = 95; // Radius of agent placement circle

  return (
    <div className="bg-[#F0EFED] border border-[#141414] p-5 flex flex-col items-center justify-center relative overflow-hidden h-[340px]">
      {/* Background grids */}
      <div className="absolute inset-0 bg-[radial-gradient(#141414_1px,transparent_1px)] [background-size:16px_16px] opacity-[0.08]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-[#F27D26]/5 blur-2xl rounded-full" />

      <h3 className="absolute top-3 left-3 font-serif italic text-[10px] uppercase text-[#141414]/60 tracking-wider">
        Communication Mesh Map
      </h3>

      <div className="relative w-[300px] h-[300px]">
        <svg className="w-full h-full relative z-10" viewBox="0 0 300 300">
          {/* Ambient center circles */}
          <circle cx={cx} cy={cy} r="8" className="fill-white stroke-[#141414] stroke-1" />
          <circle cx={cx} cy={cy} r="35" className="fill-transparent stroke-[#141414]/20 stroke-1 stroke-dasharray-[3_3]" strokeDasharray="3 3" />
          
          {/* Render connection links to the center and neighboring agents */}
          {agents.map((agent, index) => {
            const angle = (index * 2 * Math.PI) / agents.length - Math.PI / 2;
            const ax = cx + radius * Math.cos(angle);
            const ay = cy + radius * Math.sin(angle);
            const isActive = activeAgentId === agent.id;

            return (
              <g key={`links-${agent.id}`}>
                {/* Core communication spine to center */}
                <line 
                  x1={cx} 
                  y1={cy} 
                  x2={ax} 
                  y2={ay} 
                  className="transition-all duration-300"
                  style={{
                    stroke: isActive ? '#141414' : '#141414',
                    strokeWidth: isActive ? '2' : '1',
                    opacity: isActive ? '0.8' : '0.2'
                  }}
                />

                {/* Animated beam pulse flowing along the active communication link */}
                {isActive && (
                  <motion.circle
                    r="4"
                    fill={agent.color || '#F27D26'}
                    stroke="#141414"
                    strokeWidth="1"
                    animate={{
                      cx: [cx, ax],
                      cy: [cy, ay]
                    }}
                    transition={{
                      duration: 1.0,
                      repeat: Infinity,
                      ease: "linear"
                    }}
                  />
                )}
                
                {/* Inter-agent links (mesh network) */}
                {agents.map((otherAgent, oIndex) => {
                  if (oIndex <= index) return null;
                  const oAngle = (oIndex * 2 * Math.PI) / agents.length - Math.PI / 2;
                  const ox = cx + radius * Math.cos(oAngle);
                  const oy = cy + radius * Math.sin(oAngle);
                  return (
                    <line
                      key={`link-mesh-${agent.id}-${otherAgent.id}`}
                      x1={ax}
                      y1={ay}
                      x2={ox}
                      y2={oy}
                      className="stroke-[#141414]/15 stroke-1"
                      strokeDasharray="2, 4"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Render Agent Nodes */}
          {agents.map((agent, index) => {
            const angle = (index * 2 * Math.PI) / agents.length - Math.PI / 2;
            const ax = cx + radius * Math.cos(angle);
            const ay = cy + radius * Math.sin(angle);
            const isActive = activeAgentId === agent.id;

            return (
              <g key={`node-${agent.id}`} className="cursor-pointer">
                {/* Active agent outer rings */}
                {isActive && (
                  <circle
                    cx={ax}
                    cy={ay}
                    r="23"
                    fill="none"
                    stroke="#141414"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                    className="animate-[spin_8s_linear_infinite]"
                  />
                )}

                {/* Node backing */}
                <circle
                  cx={ax}
                  cy={ay}
                  r="16"
                  className="transition-all duration-200 fill-white stroke-[#141414]"
                  style={{ 
                    strokeWidth: isActive ? '2.5' : '1',
                    fill: isActive ? agent.color : '#FFFFFF'
                  }}
                />

                {/* Avatar text */}
                <text
                  x={ax}
                  y={ay + 5}
                  textAnchor="middle"
                  className="select-none text-sm font-sans"
                >
                  {agent.avatar}
                </text>
              </g>
            );
          })}

          {/* Core Master orchestrator Node (in the center) */}
          <rect
            x={cx - 11}
            y={cy - 11}
            width="22"
            height="22"
            className={`transition-all duration-300 stroke-[#141414] stroke-[1.5px] ${
              isOrchestrating ? 'fill-[#141414]' : 'fill-[#E4E3E0]'
            }`}
          />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            className={`font-mono font-bold text-[10px] select-none transition-colors duration-300 ${
              isOrchestrating ? 'fill-white' : 'fill-[#141414]'
            }`}
          >
            V
          </text>
        </svg>

        {/* Labels positioned mathematically above nodes to prevent overlap */}
        {agents.map((agent, index) => {
          const angle = (index * 2 * Math.PI) / agents.length - Math.PI / 2;
          const ax = cx + (radius + 26) * Math.cos(angle);
          const ay = cy + (radius + 26) * Math.sin(angle);
          const isActive = activeAgentId === agent.id;

          return (
            <div
              key={`label-${agent.id}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none"
              style={{ left: ax, top: ay }}
            >
              <div className={`text-[9px] font-mono font-bold px-1.5 py-0.5 border shadow-sm transition-all duration-200 uppercase leading-none tracking-tight ${
                isActive 
                  ? 'bg-[#141414] border-[#141414] text-white' 
                  : 'bg-white border-[#141414] text-[#141414]'
              }`}>
                {agent.name}
              </div>
              <div className="text-[8px] font-serif italic text-[#141414]/60 mt-0.5 max-w-[70px] truncate leading-none">
                {agent.role}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
