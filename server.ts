import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

// Load environment variables
dotenv.config();

// Initialize the Gemini API client safely and lazily
let ai: GoogleGenAI | null = null;
const key = process.env.GEMINI_API_KEY;
if (key) {
  try {
    ai = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build-vibe-scheduler',
        },
      },
    });
    console.log('Gemini API client successfully initialized.');
  } catch (err) {
    console.error('Failed to initialize Gemini API client:', err);
  }
} else {
  console.warn('Warning: GEMINI_API_KEY environment variable is not defined. Using local rule-based scheduler fallback.');
}

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '5mb' }));

// Definition of Chronotypes and their respective energy levels
interface ChronotypeRules {
  deep_work_hours: { start: number; end: number; label: string };
  shallow_work_hours: { start: number; end: number; label: string };
  creative_hours: { start: number; end: number; label: string };
}

const CHRONOTYPE_CONFIGS: Record<string, ChronotypeRules> = {
  bear: {
    deep_work_hours: { start: 9, end: 12, label: '09:00 - 12:00 (Peak)' },
    shallow_work_hours: { start: 13, end: 15, label: '13:00 - 15:00 (Trough)' },
    creative_hours: { start: 16, end: 18, label: '16:00 - 18:00 (Rebound)' }
  },
  lion: {
    deep_work_hours: { start: 7, end: 10, label: '07:00 - 10:00 (Peak)' },
    shallow_work_hours: { start: 12, end: 14, label: '12:00 - 14:00 (Trough)' },
    creative_hours: { start: 15, end: 17, label: '15:00 - 17:00 (Rebound)' }
  },
  wolf: {
    deep_work_hours: { start: 17, end: 20, label: '17:00 - 20:00 (Peak)' },
    shallow_work_hours: { start: 12, end: 14, label: '12:00 - 14:00 (Trough)' },
    creative_hours: { start: 20, end: 22, label: '20:00 - 22:00 (Rebound)' }
  },
  dolphin: {
    deep_work_hours: { start: 10, end: 12, label: '10:00 - 12:00 (Peak)' },
    shallow_work_hours: { start: 14, end: 16, label: '14:00 - 16:00 (Trough)' },
    creative_hours: { start: 18, end: 20, label: '18:00 - 20:00 (Rebound)' }
  }
};

// Health check API
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', apiInitialized: !!ai });
});

// Helper: Rule-based fallback scheduler
function calculateFallbackSchedule(
  taskDescription: string,
  chronotype: string,
  targetDateStr: string, // e.g. "2026-06-28"
  currentEvents: any[]
) {
  const normalizedChronotype = (chronotype || 'bear').toLowerCase();
  const rules = CHRONOTYPE_CONFIGS[normalizedChronotype] || CHRONOTYPE_CONFIGS.bear;

  // 1. Categorize task
  const desc = taskDescription.toLowerCase();
  let taskCategory: 'deep_work' | 'admin' | 'creative' = 'admin';
  let durationMinutes = 45;

  if (desc.includes('code') || desc.includes('refactor') || desc.includes('write') || desc.includes('study') || desc.includes('focus') || desc.includes('design') || desc.includes('develop') || desc.includes('program')) {
    taskCategory = 'deep_work';
    durationMinutes = 90;
  } else if (desc.includes('meeting') || desc.includes('sync') || desc.includes('call') || desc.includes('brainstorm') || desc.includes('social') || desc.includes('lunch') || desc.includes('coffee')) {
    taskCategory = 'creative';
    durationMinutes = 60;
  } else {
    taskCategory = 'admin';
    durationMinutes = 30;
  }

  // 2. Determine best hour
  let idealHour = 14; // Default trough/admin hour
  if (taskCategory === 'deep_work') {
    idealHour = rules.deep_work_hours.start;
  } else if (taskCategory === 'creative') {
    idealHour = rules.creative_hours.start;
  } else {
    idealHour = rules.shallow_work_hours.start;
  }

  // Helper: Format start and end dates
  const getISOForHour = (hour: number, minutes: number = 0) => {
    const d = new Date(targetDateStr);
    d.setHours(hour, minutes, 0, 0);
    // Convert to timezone offset format or keep simple ISO (with target timezone adjustment)
    return d.toISOString();
  };

  let proposedStart = getISOForHour(idealHour);
  let proposedEnd = getISOForHour(idealHour + Math.floor(durationMinutes / 60), durationMinutes % 60);

  // 3. Simple conflict checking & alternate slots
  const checkConflict = (startStr: string, endStr: string) => {
    const sTime = new Date(startStr).getTime();
    const eTime = new Date(endStr).getTime();
    return currentEvents.some((evt: any) => {
      const evtS = new Date(evt.start?.dateTime || evt.start?.date).getTime();
      const evtE = new Date(evt.end?.dateTime || evt.end?.date).getTime();
      return (sTime < evtE && eTime > evtS);
    });
  };

  let isConflicting = checkConflict(proposedStart, proposedEnd);
  
  // If conflicting, shift by 1 or 2 hours, or move to rebound/peak depending on type
  if (isConflicting) {
    let altHour = idealHour + 1;
    proposedStart = getISOForHour(altHour);
    proposedEnd = getISOForHour(altHour + Math.floor(durationMinutes / 60), durationMinutes % 60);
    isConflicting = checkConflict(proposedStart, proposedEnd);
    
    if (isConflicting) {
      // Try next day or completely different hour
      altHour = (taskCategory === 'deep_work') ? idealHour + 2 : idealHour - 2;
      proposedStart = getISOForHour(altHour);
      proposedEnd = getISOForHour(altHour + Math.floor(durationMinutes / 60), durationMinutes % 60);
    }
  }

  // 4. Determine vibe check warning
  let vibeCheckRequired = false;
  let vibeCheckWarning = '';

  // Simulate if user explicitly forced a slot (not applicable here, but logic checks)
  const proposedHour = new Date(proposedStart).getHours();
  if (taskCategory === 'deep_work' && (proposedHour < rules.deep_work_hours.start || proposedHour >= rules.deep_work_hours.end)) {
    vibeCheckRequired = true;
    vibeCheckWarning = `You are scheduling a Deep Work task ('${taskDescription}') at ${proposedHour}:00, which falls into your low-energy window for a ${chronotype.toUpperCase()}. You might feel distracted or suffer from brain fog.`;
  }

  // Generate alternative slots
  const alternativeSlots = [
    {
      start: getISOForHour(rules.deep_work_hours.start),
      end: getISOForHour(rules.deep_work_hours.start + 1.5),
      description: `Optimal Morning Peak (${rules.deep_work_hours.label})`
    },
    {
      start: getISOForHour(rules.creative_hours.start),
      end: getISOForHour(rules.creative_hours.start + 1),
      description: `Optimal Afternoon Rebound (${rules.creative_hours.label})`
    }
  ];

  const capitalizedChronotype = chronotype.charAt(0).toUpperCase() + chronotype.slice(1);
  const assistantComment = `As a **${capitalizedChronotype}**, your peak performance occurs during **${rules.deep_work_hours.label}** when your cortisol levels naturally spike. I categorized this task as **${taskCategory.replace('_', ' ')}** and placed it optimally.`;

  return {
    taskCategory,
    reasoning: `Rule-based categorization: "${taskDescription}" involves keywords matching ${taskCategory}. Scheduled to align with ${chronotype}'s typical circadian rhythm.`,
    durationMinutes,
    proposedStart,
    proposedEnd,
    vibeCheckRequired,
    vibeCheckWarning,
    alternativeSlots,
    assistantComment
  };
}

// POST endpoint: Analyze Task and Align with Chronotype
app.post('/api/vibe-scheduler/analyze-task', async (req, res) => {
  const { taskDescription, chronotype, targetDate, currentEvents, forceSlot } = req.body;

  if (!taskDescription || typeof taskDescription !== 'string') {
    return res.status(400).json({ error: 'A valid taskDescription is required.' });
  }

  const selectedChronotype = chronotype || 'bear';
  const resolvedDate = targetDate || new Date().toISOString().split('T')[0];
  const resolvedEvents = currentEvents || [];

  // If no AI client, return calculated rule-based fallbacks
  if (!ai) {
    const result = calculateFallbackSchedule(taskDescription, selectedChronotype, resolvedDate, resolvedEvents);
    return res.json(result);
  }

  try {
    const rules = CHRONOTYPE_CONFIGS[selectedChronotype.toLowerCase()] || CHRONOTYPE_CONFIGS.bear;
    const prompt = `
      You are VibeScheduler, an advanced personal concierge agent specialized in biological chronobiology.
      Analyze the user's task request and recommend the most optimal scheduling slots based on their biological energy curves.
      
      USER CONTEXT:
      - Task Description: "${taskDescription}"
      - Selected Chronotype: "${selectedChronotype}" (Bear, Lion, Wolf, or Dolphin)
      - Targeted Date: "${resolvedDate}"
      - Existing Calendar Events for that day: ${JSON.stringify(resolvedEvents)}
      - Chronotype rules for ${selectedChronotype}:
        * Deep Work (high energy required): ${rules.deep_work_hours.label}
        * Admin/Shallow Work (low energy trough): ${rules.shallow_work_hours.label}
        * Creative/Social (rebound focus): ${rules.creative_hours.label}
      - Force custom slot requests? ${forceSlot ? JSON.stringify(forceSlot) : "No"}

      YOUR GOAL:
      1. Categorize the task:
         * "deep_work" (high focus required, e.g., complex coding, writing, research, architectural design)
         * "admin" (low mental energy, e.g., replying to emails, invoices, scheduling, light admin, formatting)
         * "creative" (medium energy, social/brainstorming, e.g., meeting, sync call, coffee chat, presentation rehearsal)
      2. Suggest an ideal duration (usually 30m for admin, 60m for creative/social, 90m for deep work, or adapt from user's request).
      3. Recommend a start/end time block on the targeted date "${resolvedDate}" that aligns with their bio-energy window, while ensuring it does NOT overlap with any of their existing calendar events.
      4. Determine if a "vibeCheckRequired" is true. This happens if the scheduled slot falls into an inappropriate energy window (e.g. scheduling Deep Work in an afternoon slump) OR if the user is forcing a custom slot that conflicts with their chronotype peaks.
      5. Provide clear, empathetic biological justification in "reasoning" and a friendly coaching snippet in "assistantComment".
      6. Provide 2 alternative, highly optimized conflict-free slots in "alternativeSlots".
      
      Format your response strictly as a JSON object matching this schema:
      {
        "taskCategory": "deep_work" | "admin" | "creative",
        "reasoning": "Empathy-rich biological reasoning",
        "durationMinutes": number,
        "proposedStart": "ISO 8601 DateTime String",
        "proposedEnd": "ISO 8601 DateTime String",
        "vibeCheckRequired": boolean,
        "vibeCheckWarning": "Alert message if scheduled during a slump or mismatch, otherwise empty",
        "alternativeSlots": [
          {
            "start": "ISO 8601 DateTime String",
            "end": "ISO 8601 DateTime String",
            "description": "Short label (e.g. 'Morning peak focus')"
          }
        ],
        "assistantComment": "Coaching note"
      }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-1.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            taskCategory: { type: Type.STRING, enum: ['deep_work', 'admin', 'creative'] },
            reasoning: { type: Type.STRING },
            durationMinutes: { type: Type.INTEGER },
            proposedStart: { type: Type.STRING },
            proposedEnd: { type: Type.STRING },
            vibeCheckRequired: { type: Type.BOOLEAN },
            vibeCheckWarning: { type: Type.STRING },
            alternativeSlots: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  start: { type: Type.STRING },
                  end: { type: Type.STRING },
                  description: { type: Type.STRING }
                },
                required: ['start', 'end', 'description']
              }
            },
            assistantComment: { type: Type.STRING }
          },
          required: [
            'taskCategory',
            'reasoning',
            'durationMinutes',
            'proposedStart',
            'proposedEnd',
            'vibeCheckRequired',
            'vibeCheckWarning',
            'alternativeSlots',
            'assistantComment'
          ]
        }
      }
    });

    const parsedResult = JSON.parse(response.text || '{}');
    res.json(parsedResult);

  } catch (err: any) {
    console.error('Gemini scheduling assessment failed:', err);
    // Fall back to rule-based schedule on model failure
    const fallback = calculateFallbackSchedule(taskDescription, selectedChronotype, resolvedDate, resolvedEvents);
    res.json(fallback);
  }
});

// Setup development server middleware or production serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VibeScheduler Server is running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
