import React from 'react';
import { Agent } from '../types';
import { Sparkles, Trash2, Globe, Calculator, CloudSun } from 'lucide-react';

interface AgentCardProps {
  agent: Agent;
  onUpdate: (updatedAgent: Agent) => void;
  onDelete: () => void;
  isDeletable: boolean;
}

const AVATARS = [
  '👩‍💻', '👨‍💻', '🤖', '🕵️‍♂️', '🧙‍♂️', '🧠', '🦉', '🦊', '🚀', '🔬', '🎨', '⚖️'
];

const COLORS = [
  { name: 'Studio Orange', value: '#F27D26', border: 'border-[#141414]', text: 'text-[#F27D26]' },
  { name: 'Indigo Accent', value: '#6366f1', border: 'border-[#141414]', text: 'text-indigo-600' },
  { name: 'Emerald', value: '#10b981', border: 'border-[#141414]', text: 'text-emerald-600' },
  { name: 'Amber', value: '#f59e0b', border: 'border-[#141414]', text: 'text-amber-600' },
  { name: 'Rose', value: '#f43f5e', border: 'border-[#141414]', text: 'text-rose-600' },
  { name: 'Cyan', value: '#06b6d4', border: 'border-[#141414]', text: 'text-cyan-600' },
];

export const AgentCard: React.FC<AgentCardProps> = ({ agent, onUpdate, onDelete, isDeletable }) => {
  const selectedColor = COLORS.find(c => c.value === agent.color) || COLORS[0];

  const handleFieldChange = (field: keyof Agent, value: any) => {
    onUpdate({
      ...agent,
      [field]: value,
    });
  };

  const handleToolToggle = (toolKey: keyof Agent['tools']) => {
    onUpdate({
      ...agent,
      tools: {
        ...agent.tools,
        [toolKey]: !agent.tools[toolKey],
      },
    });
  };

  return (
    <div className="p-4 bg-white border border-[#141414] hover:shadow-[4px_4px_0px_0px_#141414] transition-all duration-150 flex flex-col justify-between">
      <div>
        {/* Header with Avatar and Delete */}
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-[#141414] border-dashed">
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={agent.avatar}
                onChange={(e) => handleFieldChange('avatar', e.target.value)}
                className="w-10 h-10 bg-[#F0EFED] hover:bg-[#E4E3E0] transition flex items-center justify-center text-xl appearance-none text-center cursor-pointer border border-[#141414] outline-none font-mono"
              >
                {AVATARS.map(avatar => (
                  <option key={avatar} value={avatar}>{avatar}</option>
                ))}
              </select>
              <div 
                className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border border-[#141414]" 
                style={{ backgroundColor: agent.color }} 
              />
            </div>
            <div className="min-w-0">
              <input
                type="text"
                value={agent.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                className="font-bold text-xs text-[#141414] bg-transparent border-b border-transparent hover:border-[#141414] focus:border-[#141414] focus:outline-none transition py-0.5 px-1 w-28 uppercase tracking-tight"
                placeholder="Agent Name"
              />
              <div className="text-[10px] text-[#141414]/70 flex items-center gap-1 mt-0.5 px-1">
                <Sparkles className="w-2.5 h-2.5 text-[#F27D26]" />
                <input
                  type="text"
                  value={agent.role}
                  onChange={(e) => handleFieldChange('role', e.target.value)}
                  className="bg-transparent border-b border-transparent hover:border-[#141414] focus:border-[#141414] focus:outline-none transition text-[#141414]/60 py-0.5 px-0.5 text-[9px] uppercase tracking-wider"
                  placeholder="Role (e.g. Writer)"
                />
              </div>
            </div>
          </div>

          {isDeletable && (
            <button
              onClick={onDelete}
              className="p-1.5 text-[#141414]/50 hover:text-white hover:bg-rose-600 border border-transparent hover:border-[#141414] transition cursor-pointer"
              title="Delete Agent"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* System Instructions */}
        <div className="mb-3">
          <label className="block font-serif italic text-[10px] uppercase text-[#141414]/60 mb-1">
            System Instructions
          </label>
          <textarea
            value={agent.systemInstruction}
            onChange={(e) => handleFieldChange('systemInstruction', e.target.value)}
            className="w-full h-20 bg-[#F0EFED] border border-[#141414] text-xs font-mono text-[#141414] p-2 placeholder-[#141414]/40 focus:outline-none focus:ring-1 focus:ring-[#141414] transition resize-none leading-normal"
            placeholder="Instruct your agent on personality, guidelines..."
          />
        </div>
      </div>

      {/* Styling Controls & Tools Row */}
      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#141414] border-dashed">
        {/* Colors selector */}
        <div>
          <label className="block font-serif italic text-[10px] uppercase text-[#141414]/60 mb-1">
            Palette Accent
          </label>
          <div className="flex flex-wrap gap-1">
            {COLORS.map((color) => (
              <button
                key={color.value}
                onClick={() => handleFieldChange('color', color.value)}
                className={`w-4 h-4 rounded-full transition-transform duration-100 border border-[#141414] ${agent.color === color.value ? 'scale-125 ring-1 ring-[#141414] ring-offset-1' : 'hover:scale-110'}`}
                style={{ backgroundColor: color.value }}
                title={color.name}
              />
            ))}
          </div>
        </div>

        {/* Tool Activation switches */}
        <div>
          <label className="block font-serif italic text-[10px] uppercase text-[#141414]/60 mb-1">
            Agentic Tools
          </label>
          <div className="flex gap-1">
            <button
              onClick={() => handleToolToggle('googleSearch')}
              className={`p-1 border transition-all cursor-pointer ${agent.tools.googleSearch ? 'bg-[#141414] border-[#141414] text-white' : 'bg-white border-[#141414] text-[#141414]/40 hover:text-[#141414]'}`}
              title="Toggle Google Search Grounding"
            >
              <Globe className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleToolToggle('calculator')}
              className={`p-1 border transition-all cursor-pointer ${agent.tools.calculator ? 'bg-[#141414] border-[#141414] text-white' : 'bg-white border-[#141414] text-[#141414]/40 hover:text-[#141414]'}`}
              title="Toggle Calculator"
            >
              <Calculator className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleToolToggle('weather')}
              className={`p-1 border transition-all cursor-pointer ${agent.tools.weather ? 'bg-[#141414] border-[#141414] text-white' : 'bg-white border-[#141414] text-[#141414]/40 hover:text-[#141414]'}`}
              title="Toggle Weather API"
            >
              <CloudSun className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
