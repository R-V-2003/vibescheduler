import React, { useState, useEffect } from 'react';
import { 
  Calendar, Zap, Clock, User, Sun, Moon, Sparkles, AlertOctagon, 
  Trash2, RefreshCw, LogOut, Check, X, Info, ChevronRight, Coffee, ShieldAlert,
  CalendarCheck, Compass, Settings, UserCheck, HelpCircle, Activity, ArrowRight,
  TrendingUp, AlertTriangle, CheckSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { initAuth, googleSignIn, logout, getAccessToken } from './firebase';

// Types for scheduling
interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  category?: 'deep_work' | 'admin' | 'creative' | 'other';
  alignmentScore?: number; // 0 to 100
}

interface SuggestionResult {
  taskCategory: 'deep_work' | 'admin' | 'creative';
  reasoning: string;
  durationMinutes: number;
  proposedStart: string;
  proposedEnd: string;
  vibeCheckRequired: boolean;
  vibeCheckWarning: string;
  alternativeSlots: Array<{ start: string; end: string; description: string }>;
  assistantComment: string;
}

// Chronotypes & Details
interface ChronotypeInfo {
  id: 'bear' | 'lion' | 'wolf' | 'dolphin';
  name: string;
  emoji: string;
  tagline: string;
  desc: string;
  deepWorkRange: string;
  adminRange: string;
  creativeRange: string;
}

const CHRONOTYPES: ChronotypeInfo[] = [
  {
    id: 'bear',
    name: 'Bear (Standard)',
    emoji: '🐻',
    tagline: 'Circadian aligned with the sun',
    desc: 'Bears wake up with the sun and wind down in the evening. Their peak focus starts in the mid-morning, followed by an afternoon slump and a gentle rebound in the late afternoon.',
    deepWorkRange: '09:00 - 12:00',
    adminRange: '13:00 - 15:00',
    creativeRange: '16:00 - 18:00'
  },
  {
    id: 'lion',
    name: 'Lion (Morning Bird)',
    emoji: '🦁',
    tagline: 'High-energy early riser',
    desc: 'Lions hit the ground running with intense focus very early in the morning. They face a sharp slump in the early afternoon and a minor rebound before winding down early for sleep.',
    deepWorkRange: '07:00 - 10:00',
    adminRange: '12:00 - 14:00',
    creativeRange: '15:00 - 17:00'
  },
  {
    id: 'wolf',
    name: 'Wolf (Night Owl)',
    emoji: '🐺',
    tagline: 'Late-afternoon peak performer',
    desc: 'Wolves sleep in late and start their day slowly. They hit their peak focus in the late afternoon and early evening, staying sharp long after others have turned off.',
    deepWorkRange: '17:00 - 20:00',
    adminRange: '12:00 - 14:00',
    creativeRange: '20:00 - 22:00'
  },
  {
    id: 'dolphin',
    name: 'Dolphin (Irregular)',
    emoji: '🐬',
    tagline: 'Intermittent focus cycles',
    desc: 'Dolphins have light, sensitive sleep cycles and irregular energy spikes. They find focus in short, high-efficiency bursts, usually mid-day and late in the evening.',
    deepWorkRange: '10:00 - 12:00',
    adminRange: '14:00 - 16:00',
    creativeRange: '18:00 - 20:00'
  }
];

export default function App() {
  // Authentication & Mode State
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSandboxMode, setIsSandboxMode] = useState(false);

  // Scheduler App State
  const [chronotype, setChronotype] = useState<'bear' | 'lion' | 'wolf' | 'dolphin'>('bear');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Task scheduling inputs
  const [taskInput, setTaskInput] = useState<string>('');
  const [forceCategory, setForceCategory] = useState<'auto' | 'deep_work' | 'admin' | 'creative'>('auto');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Suggested outcome
  const [proposal, setProposal] = useState<SuggestionResult | null>(null);
  const [vibeCheckOpen, setVibeCheckOpen] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);

  // Delete Confirmation State
  const [deletingEvent, setDeletingEvent] = useState<CalendarEvent | null>(null);

  // SVG Chart State (Active Hover Point)
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  // Local sandbox data store to simulate real Google Calendar
  const [sandboxEvents, setSandboxEvents] = useState<CalendarEvent[]>([
    {
      id: 'mock_1',
      summary: 'Sync with Team (Design Systems)',
      description: 'Review color variable tokens and typography choices.',
      start: { dateTime: `${new Date().toISOString().split('T')[0]}T10:30:00` },
      end: { dateTime: `${new Date().toISOString().split('T')[0]}T11:30:00` },
      category: 'creative',
      alignmentScore: 85
    },
    {
      id: 'mock_2',
      summary: 'Bi-annual Cloud Audit (PII Screening)',
      description: 'Audit logs for potential security leaks.',
      start: { dateTime: `${new Date().toISOString().split('T')[0]}T13:30:00` },
      end: { dateTime: `${new Date().toISOString().split('T')[0]}T14:30:00` },
      category: 'admin',
      alignmentScore: 95
    }
  ]);

  // Hook into Firebase Auth
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, currentToken) => {
        setUser(currentUser);
        setToken(currentToken);
        setIsAuthLoading(false);
        setIsSandboxMode(false);
      },
      () => {
        setIsAuthLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch events whenever date, auth token, or sandbox mode changes
  useEffect(() => {
    fetchEvents();
  }, [selectedDate, token, isSandboxMode, sandboxEvents]);

  // Fetch Google Calendar Events
  const fetchEvents = async () => {
    if (isSandboxMode) {
      // Filter sandbox events for the active date
      const dateFiltered = sandboxEvents.filter(evt => {
        const dStr = evt.start.dateTime || evt.start.date;
        return dStr ? dStr.startsWith(selectedDate) : false;
      });
      // Calculate alignment scores based on active chronotype
      const aligned = dateFiltered.map(evt => {
        const startHour = new Date(evt.start.dateTime || evt.start.date || '').getHours();
        const score = getEnergyScoreForHour(startHour, chronotype, evt.category || 'other');
        return { ...evt, alignmentScore: score };
      });
      setEvents(aligned);
      setSyncError(null);
      return;
    }

    if (!token) return;

    setIsSyncing(true);
    setSyncError(null);
    try {
      // Start and end of selected day
      const timeMin = new Date(`${selectedDate}T00:00:00`).toISOString();
      const timeMax = new Date(`${selectedDate}T23:59:59`).toISOString();

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (!res.ok) {
        if (res.status === 401) {
          // Token expired, require re-authentication
          setToken(null);
          setUser(null);
          throw new Error('Google authentication expired. Please sign in again.');
        }
        let detailedError = '';
        try {
          const errData = await res.json();
          detailedError = errData?.error?.message || JSON.stringify(errData);
        } catch (_) {
          try {
            detailedError = await res.text();
          } catch (_) {}
        }
        throw new Error(detailedError || `Failed to retrieve calendar events from Google (Status ${res.status}).`);
      }

      const data = await res.json();
      const googleEvents = (data.items || []).map((item: any) => {
        const desc = item.description || '';
        // Look for custom tag [deep_work], [admin], [creative] in description to pre-categorize
        let category: 'deep_work' | 'admin' | 'creative' | 'other' = 'other';
        if (desc.includes('[deep_work]') || item.summary.toLowerCase().includes('focus') || item.summary.toLowerCase().includes('code')) {
          category = 'deep_work';
        } else if (desc.includes('[admin]') || item.summary.toLowerCase().includes('email') || item.summary.toLowerCase().includes('bills')) {
          category = 'admin';
        } else if (desc.includes('[creative]') || item.summary.toLowerCase().includes('sync') || item.summary.toLowerCase().includes('meeting')) {
          category = 'creative';
        }

        const startHour = new Date(item.start?.dateTime || item.start?.date).getHours();
        const alignmentScore = getEnergyScoreForHour(startHour, chronotype, category);

        return {
          id: item.id,
          summary: item.summary || 'Untitled Event',
          description: item.description,
          start: item.start,
          end: item.end,
          category,
          alignmentScore
        };
      });

      setEvents(googleEvents);
    } catch (err: any) {
      console.error(err);
      setSyncError(err.message || 'Error syncing calendar.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Google Sign-In trigger
  const handleLogin = async () => {
    setIsAuthLoading(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setToken(result.accessToken);
        setUser(result.user);
        setIsSandboxMode(false);
      }
    } catch (err) {
      console.error('Google Auth Failed:', err);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setToken(null);
    setUser(null);
    setIsSandboxMode(false);
  };

  // Get bio-energy score for a specific hour based on chronotype
  const getEnergyScoreForHour = (hour: number, cType: 'bear' | 'lion' | 'wolf' | 'dolphin', taskType: string): number => {
    // Return relative alignment score 0-100 of this hour with the category
    let bioEnergy = 50; // standard baseline

    if (cType === 'bear') {
      if (hour >= 9 && hour < 12) bioEnergy = 95;      // Morning Peak
      else if (hour >= 13 && hour < 15) bioEnergy = 30; // Slump
      else if (hour >= 16 && hour < 18) bioEnergy = 75; // Rebound
      else if (hour >= 22 || hour < 6) bioEnergy = 10;   // Sleeping
    } else if (cType === 'lion') {
      if (hour >= 7 && hour < 10) bioEnergy = 95;
      else if (hour >= 12 && hour < 14) bioEnergy = 25;
      else if (hour >= 15 && hour < 17) bioEnergy = 75;
      else if (hour >= 21 || hour < 5) bioEnergy = 10;
    } else if (cType === 'wolf') {
      if (hour >= 17 && hour < 20) bioEnergy = 95;
      else if (hour >= 12 && hour < 14) bioEnergy = 30;
      else if (hour >= 20 && hour < 22) bioEnergy = 80;
      else if (hour >= 2 || hour < 9) bioEnergy = 10;
    } else if (cType === 'dolphin') {
      if (hour >= 10 && hour < 12) bioEnergy = 90;
      else if (hour >= 14 && hour < 16) bioEnergy = 35;
      else if (hour >= 18 && hour < 20) bioEnergy = 80;
      else if (hour >= 23 || hour < 7) bioEnergy = 15;
    }

    if (taskType === 'deep_work') {
      return bioEnergy; // Matches energy level directly
    } else if (taskType === 'admin') {
      // Admin is ideal during slumps (low energy) or rebound!
      if (bioEnergy <= 40) return 95; // Perfect alignment for low energy task!
      if (bioEnergy >= 85) return 40; // Sub-optimal (wasting peak energy on admin)
      return 70;
    } else if (taskType === 'creative') {
      // Creative/Social matches rebound or moderate energy
      if (bioEnergy >= 70 && bioEnergy < 90) return 95;
      if (bioEnergy >= 90) return 75; // Good, but peak is better for deep focus
      if (bioEnergy <= 40) return 45; // Hard to collaborate when slumping
      return 65;
    }
    return Math.max(15, bioEnergy);
  };

  // Generate energy values for SVG path (24 points)
  const getEnergyDataPoints = (cType: 'bear' | 'lion' | 'wolf' | 'dolphin') => {
    return Array.from({ length: 24 }, (_, h) => {
      let energy = 50;
      if (cType === 'bear') {
        if (h >= 9 && h < 12) energy = 95;
        else if (h >= 13 && h < 15) energy = 30;
        else if (h >= 16 && h < 18) energy = 75;
        else if (h >= 22 || h < 6) energy = 10;
        else if (h === 8 || h === 12 || h === 15 || h === 18) energy = 60;
      } else if (cType === 'lion') {
        if (h >= 7 && h < 10) energy = 95;
        else if (h >= 12 && h < 14) energy = 25;
        else if (h >= 15 && h < 17) energy = 75;
        else if (h >= 21 || h < 5) energy = 10;
        else if (h === 6 || h === 10 || h === 11 || h === 14 || h === 17) energy = 55;
      } else if (cType === 'wolf') {
        if (h >= 17 && h < 20) energy = 95;
        else if (h >= 12 && h < 14) energy = 30;
        else if (h >= 20 && h < 22) energy = 80;
        else if (h >= 2 || h < 9) energy = 10;
        else if (h === 10 || h === 11 || h === 14 || h === 15 || h === 16 || h === 22 || h === 23) energy = 60;
      } else if (cType === 'dolphin') {
        if (h >= 10 && h < 12) energy = 90;
        else if (h >= 14 && h < 16) energy = 35;
        else if (h >= 18 && h < 20) energy = 80;
        else if (h >= 23 || h < 7) energy = 15;
        else if (h === 8 || h === 9 || h === 12 || h === 13 || h === 17 || h === 21) energy = 55;
      }
      return { hour: h, val: energy };
    });
  };

  // SVG Coordinates mapping
  const points = getEnergyDataPoints(chronotype);
  const chartHeight = 120;
  const chartWidth = 360;
  const padding = 15;
  const xScale = (chartWidth - padding * 2) / 23;
  const yScale = (chartHeight - padding * 2) / 100;

  // Convert hours & energy value to SVG path coordinates
  const svgPoints = points.map(pt => {
    const x = padding + pt.hour * xScale;
    const y = chartHeight - padding - pt.val * yScale;
    return `${x},${y}`;
  });

  const areaPath = `
    M ${padding},${chartHeight - padding}
    L ${svgPoints.join(' L ')}
    L ${chartWidth - padding},${chartHeight - padding}
    Z
  `;

  const strokePath = `M ${svgPoints.join(' L ')}`;

  // Core Loop Step 1 & 2: User Input -> Energy Context Assessment & Calendar Check
  const handleAnalyzeTask = async () => {
    if (!taskInput.trim()) return;

    setIsAnalyzing(true);
    setProposal(null);

    try {
      // Map events to simple structure for the API call to check availability
      const existingBlocks = events.map(evt => ({
        summary: evt.summary,
        start: evt.start.dateTime || evt.start.date,
        end: evt.end.dateTime || evt.end.date
      }));

      const res = await fetch('/api/vibe-scheduler/analyze-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskDescription: taskInput,
          chronotype,
          targetDate: selectedDate,
          currentEvents: existingBlocks,
          forceCategory: forceCategory !== 'auto' ? forceCategory : undefined
        })
      });

      if (!res.ok) {
        throw new Error('Failed to analyze task with VibeScheduler agent.');
      }

      const result: SuggestionResult = await res.json();
      setProposal(result);

      // Core Loop Step 3: Trigger Vibe-Check prompt confirmation if warning found
      if (result.vibeCheckRequired) {
        setVibeCheckOpen(true);
      } else {
        // Automatically proceed to preview slot
        setVibeCheckOpen(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Accept recommended aligned slot
  const handleApplyProposal = (slotStart: string, slotEnd: string) => {
    if (!proposal) return;
    setProposal({
      ...proposal,
      proposedStart: slotStart,
      proposedEnd: slotEnd,
      vibeCheckRequired: false // clear check since we moved to optimized slot
    });
    setVibeCheckOpen(false);
  };

  // Schedule final item to actual Google Calendar or Sandbox
  const handleConfirmSchedule = async () => {
    if (!proposal) return;

    setIsScheduling(true);
    try {
      const summary = taskInput;
      const desc = `${proposal.assistantComment}\n\n[${proposal.taskCategory}] - Bio-aligned with ${chronotype.toUpperCase()} circadian curve.\n\n${proposal.reasoning}`;

      if (isSandboxMode) {
        const newMock: CalendarEvent = {
          id: `mock_${Date.now()}`,
          summary,
          description: desc,
          start: { dateTime: proposal.proposedStart },
          end: { dateTime: proposal.proposedEnd },
          category: proposal.taskCategory,
          alignmentScore: getEnergyScoreForHour(
            new Date(proposal.proposedStart).getHours(),
            chronotype,
            proposal.taskCategory
          )
        };
        setSandboxEvents(prev => [...prev, newMock]);
        setTaskInput('');
        setProposal(null);
        alert('Event successfully scheduled to Sandbox Calendar! 🗓️');
      } else if (token) {
        const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            summary,
            description: desc,
            start: { dateTime: proposal.proposedStart },
            end: { dateTime: proposal.proposedEnd }
          })
        });

        if (!res.ok) {
          throw new Error('Failed to create event on Google Calendar.');
        }

        setTaskInput('');
        setProposal(null);
        await fetchEvents();
        alert('Event successfully created in your real Google Calendar! 🎉');
      }
    } catch (err: any) {
      alert(`Scheduling failed: ${err.message}`);
    } finally {
      setIsScheduling(false);
    }
  };

  // Google Calendar Delete Action with mandatory warning confirmation
  const handleDeleteEvent = async (event: CalendarEvent) => {
    const isConfirmed = window.confirm(
      `🗑️ Calendar Deletion warning:\n\nAre you sure you want to delete "${event.summary}" from Google Calendar? This action is irreversible.`
    );
    
    if (!isConfirmed) return;

    try {
      if (isSandboxMode) {
        setSandboxEvents(prev => prev.filter(e => e.id !== event.id));
        alert('Event deleted from Sandbox Calendar.');
      } else if (token) {
        const res = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${event.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (!res.ok) {
          throw new Error('Failed to delete Google Calendar event.');
        }

        await fetchEvents();
        alert('Event successfully removed from Google Calendar.');
      }
    } catch (err: any) {
      alert(`Deletion failed: ${err.message}`);
    }
  };

  // Simple template loader
  const handleLoadTemplate = (title: string, category: 'deep_work' | 'admin' | 'creative') => {
    setTaskInput(title);
    setForceCategory(category);
  };

  // Compute daily calendar bio-compatibility statistics
  const getCalendarBioSyncStatistics = () => {
    if (events.length === 0) return { score: 100, msg: 'Clear schedule' };
    const alignedCount = events.filter(evt => (evt.alignmentScore || 0) >= 70).length;
    const score = Math.round((alignedCount / events.length) * 100);

    let msg = 'Harmonious schedule! Your tasks align well with your biology.';
    if (score < 40) msg = '⚠️ Extreme fatigue risk! Multiple focus tasks scheduled during slumps.';
    else if (score < 70) msg = 'Circadian friction detected. Consider shifting focus tasks to mornings.';

    return { score, msg };
  };

  const currentStats = getCalendarBioSyncStatistics();

  return (
    <div id="vibe-scheduler-app" className="w-full min-h-screen bg-[#F3F4F6] text-[#1F2937] font-sans antialiased">
      
      {/* Visual Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-xs px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Zap className="w-5 h-5 fill-indigo-200" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-gray-900">VibeScheduler</h1>
            <p className="text-[11px] text-gray-500 font-medium tracking-wide uppercase">Energy-Aware Personal Scheduler</p>
          </div>
        </div>

        {/* Auth / Mode Banner Controls */}
        <div className="flex items-center gap-3">
          {isSandboxMode && (
            <div className="px-3 py-1 bg-amber-50 border border-amber-200 rounded-full flex items-center gap-1.5 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
              <span className="text-xs font-semibold text-amber-800">Sandbox / Preview Mode</span>
            </div>
          )}

          {!isAuthLoading && (
            <>
              {user ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-right">
                    <span className="text-xs font-bold text-gray-800 hidden sm:inline">{user.displayName || 'Vibe User'}</span>
                    <span className="text-[10px] text-gray-500 block leading-none font-medium">Google Sync Active</span>
                  </div>
                  <button 
                    onClick={handleLogout}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 cursor-pointer transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {!isSandboxMode && (
                    <button
                      onClick={() => setIsSandboxMode(true)}
                      className="px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition cursor-pointer"
                    >
                      Use Sandbox (Offline Demo)
                    </button>
                  )}
                  <button 
                    onClick={handleLogin}
                    className="gsi-material-button py-1.5 px-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold text-xs rounded-lg shadow-2xs flex items-center gap-2 cursor-pointer transition"
                  >
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    </svg>
                    Google Calendar Login
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </header>

      {/* Main Full Auth-Lock Interface for Clean Experience */}
      {!user && !isSandboxMode ? (
        <div className="max-w-md mx-auto my-16 bg-white border border-gray-200 rounded-2xl shadow-lg p-8 text-center">
          <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl mx-auto flex items-center justify-center mb-6">
            <Zap className="w-8 h-8 fill-indigo-200" />
          </div>
          <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">Biological Energy Optimizer</h2>
          <p className="text-sm text-gray-600 mt-2.5 leading-relaxed">
            Protect your biological battery. VibeScheduler manages your Google Calendar automatically by aligning high-focus work with your biological peak hours and warning you during slumps.
          </p>

          <div className="mt-8 space-y-4">
            <button 
              onClick={handleLogin}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md cursor-pointer transition flex items-center justify-center gap-3 text-sm"
            >
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 fill-white">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              </svg>
              Sign In with Google Account
            </button>
            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-gray-200"></div>
              <span className="flex-shrink mx-4 text-xs font-semibold text-gray-400 uppercase">Or</span>
              <div className="flex-grow border-t border-gray-200"></div>
            </div>
            <button 
              onClick={() => setIsSandboxMode(true)}
              className="w-full py-3 bg-gray-50 hover:bg-gray-100 text-gray-700 font-bold rounded-xl border border-gray-200 shadow-2xs transition cursor-pointer text-sm"
            >
              Continue to Offline Sandbox
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Lock className="w-3.5 h-3.5 text-gray-400" />
            <span>Secure encryption. Tokens kept in-memory only.</span>
          </div>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT PANEL: Chronotype Settings & biological Curve */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Chronotype Config Card */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                <Compass className="w-5 h-5 text-indigo-600" />
                <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">Select Biological Chronotype</h2>
              </div>
              
              {/* Selector Buttons */}
              <div className="grid grid-cols-2 gap-2">
                {CHRONOTYPES.map(type => {
                  const isActive = chronotype === type.id;
                  return (
                    <button
                      key={type.id}
                      onClick={() => setChronotype(type.id)}
                      className={`p-3 rounded-xl border text-left transition duration-200 cursor-pointer flex flex-col justify-between h-20 ${
                        isActive 
                          ? 'border-indigo-600 bg-indigo-50/50 text-indigo-950 ring-1 ring-indigo-600' 
                          : 'border-gray-200 hover:bg-gray-50 text-gray-700'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xl">{type.emoji}</span>
                        {isActive && <div className="w-2 h-2 rounded-full bg-indigo-600"></div>}
                      </div>
                      <span className="text-xs font-bold leading-tight mt-1">{type.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Selected Chronotype Details */}
              {CHRONOTYPES.find(t => t.id === chronotype) && (
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-gray-900">
                      {CHRONOTYPES.find(t => t.id === chronotype)?.name}
                    </span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-800 font-semibold px-2 py-0.5 rounded-full">
                      {CHRONOTYPES.find(t => t.id === chronotype)?.tagline}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {CHRONOTYPES.find(t => t.id === chronotype)?.desc}
                  </p>
                </div>
              )}
            </div>

            {/* Dynamic Interactive Bio-Energy Curve Chart */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600" />
                  <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">Dynamic Energy Curve</h2>
                </div>
                <div className="text-[10px] font-bold font-mono bg-gray-100 px-2 py-0.5 rounded-md text-gray-600">24H CIRCADIAN MATRIX</div>
              </div>

              <div className="relative bg-gray-900 border border-gray-800 rounded-xl p-3 flex flex-col justify-between overflow-hidden h-44">
                {/* Background grid lines */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:16px_16px] opacity-25"></div>

                {/* Plotting Curve */}
                <svg className="w-full h-28 relative z-10 overflow-visible" viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
                  <defs>
                    <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818CF8" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#312E81" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  
                  {/* Grid guidelines */}
                  <line x1={padding} y1={chartHeight / 2} x2={chartWidth - padding} y2={chartHeight / 2} stroke="#374151" strokeWidth="0.5" strokeDasharray="3,3" />
                  
                  {/* Area fill */}
                  <path d={areaPath} fill="url(#curveGradient)" />
                  {/* Stroke outline */}
                  <path d={strokePath} fill="none" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />

                  {/* Points / Hover Nodes */}
                  {points.map((pt, idx) => {
                    const x = padding + pt.hour * xScale;
                    const y = chartHeight - padding - pt.val * yScale;
                    const isHovered = hoveredHour === pt.hour;
                    const isCurrentHour = new Date().getHours() === pt.hour;

                    return (
                      <g key={pt.hour}>
                        {isHovered && (
                          <circle cx={x} cy={y} r="6" fill="#F59E0B" stroke="#ffffff" strokeWidth="1.5" className="shadow-xs z-30" />
                        )}
                        {isCurrentHour && (
                          <line x1={x} y1={padding} x2={x} y2={chartHeight - padding} stroke="#EF4444" strokeWidth="1" strokeDasharray="2,2" />
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Floating tooltip/details details */}
                <div className="relative z-20 flex items-center justify-between mt-1 text-white border-t border-gray-800 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gray-400">Biological Clock</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#F59E0B]">
                      {hoveredHour !== null ? `${hoveredHour}:00` : `${new Date().getHours()}:00 (Now)`}
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono ml-2">
                      Energy: {points[hoveredHour !== null ? hoveredHour : new Date().getHours()]?.val}%
                    </span>
                  </div>
                </div>

                {/* Hotspot tracking row for hover triggers */}
                <div className="absolute inset-x-0 top-3 h-28 flex z-30 px-3.5 justify-between">
                  {points.map(pt => (
                    <div
                      key={pt.hour}
                      className="flex-1 h-full cursor-pointer"
                      onMouseEnter={() => setHoveredHour(pt.hour)}
                      onMouseLeave={() => setHoveredHour(null)}
                      title={`Time: ${pt.hour}:00 | Energy: ${pt.val}%`}
                    />
                  ))}
                </div>
              </div>

              {/* Energy Zones Legends */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="flex items-center gap-1.5 bg-amber-50 rounded-lg p-2 border border-amber-100 text-[10px] text-amber-900">
                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                  <div className="min-w-0">
                    <span className="font-bold block uppercase leading-none">Peak Focus</span>
                    <span className="text-gray-500 font-mono tracking-tight mt-0.5 block truncate">
                      {CHRONOTYPES.find(t => t.id === chronotype)?.deepWorkRange}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-blue-50 rounded-lg p-2 border border-blue-100 text-[10px] text-blue-900">
                  <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                  <div className="min-w-0">
                    <span className="font-bold block uppercase leading-none">Rebound</span>
                    <span className="text-gray-500 font-mono tracking-tight mt-0.5 block truncate">
                      {CHRONOTYPES.find(t => t.id === chronotype)?.creativeRange}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-emerald-50 rounded-lg p-2 border border-emerald-100 text-[10px] text-emerald-950 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                  <div className="min-w-0">
                    <span className="font-bold block uppercase leading-none">Admin Trough</span>
                    <span className="text-gray-500 font-mono tracking-tight mt-0.5 block truncate">
                      {CHRONOTYPES.find(t => t.id === chronotype)?.adminRange}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Concierge Coaching / Stats panel */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">Sync Diagnostics</h2>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-600">Daily Bio-Sync Status</span>
                  <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${
                    currentStats.score >= 80 ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {currentStats.score}% Sync
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-300 ${
                      currentStats.score >= 80 ? 'bg-green-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${currentStats.score}%` }}
                  ></div>
                </div>

                <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-100">
                  {currentStats.msg}
                </p>
              </div>
            </div>

          </div>

          {/* CENTER PANEL: Google Calendar Grid & Agent Scheduling */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Calendar Event Fetch Control Grid */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">Biological Calendar</h2>
                </div>
                
                {/* Date Controls */}
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="border border-gray-300 text-xs font-bold font-mono rounded-lg px-2 py-1 focus:ring-1 focus:ring-indigo-500 outline-none"
                  />
                  <button
                    onClick={fetchEvents}
                    disabled={isSyncing}
                    className="p-1 text-gray-500 hover:text-gray-800 border border-gray-200 hover:bg-gray-50 rounded-lg cursor-pointer transition"
                    title="Force refresh events"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-indigo-600' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Real vs Mock Events Listing */}
              {isSyncing ? (
                <div className="py-12 text-center flex flex-col items-center justify-center gap-2.5">
                  <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Synchronizing events from Calendar API...</span>
                </div>
              ) : syncError ? (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-3 text-left">
                  <div className="flex items-start gap-3">
                    <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-red-800">Connection Error</span>
                      <p className="text-xs text-red-700 leading-relaxed">
                        {syncError.split(/(https?:\/\/[^\s]+)/g).map((part, index) => {
                          if (part.match(/https?:\/\/[^\s]+/)) {
                            return (
                              <a
                                key={index}
                                href={part}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-indigo-600 hover:text-indigo-800 underline font-semibold break-all"
                              >
                                {part}
                              </a>
                            );
                          }
                          return <span key={index}>{part}</span>;
                        })}
                      </p>
                    </div>
                  </div>
                  
                  {syncError.toLowerCase().includes('disabled') && (
                    <div className="p-3 bg-white border border-red-100 rounded-lg text-xs text-gray-700 space-y-2">
                      <span className="font-extrabold text-gray-900 block">💡 Action Required: Enable Google Calendar API</span>
                      <p className="leading-relaxed text-[11px]">
                        To resolve this, please click the <strong>Google Cloud Console link</strong> listed in the error message above. In the console window that opens, make sure you are signed in with your developer account and click the <strong>Enable</strong> button to activate the Google Calendar API for this workspace.
                      </p>
                      <p className="text-[10px] text-gray-500 italic">
                        Once enabled, please wait about 30–60 seconds for Google to propagate the change, then click the refresh button above.
                      </p>
                    </div>
                  )}
                </div>
              ) : events.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl bg-gray-50">
                  <CalendarCheck className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <span className="text-xs font-bold text-gray-500 uppercase block tracking-wider">Quiet Day</span>
                  <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">No events scheduled. Use the form below to plan bio-aligned activities.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">
                  {events.map(event => {
                    const startLocal = event.start.dateTime 
                      ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                      : 'All Day';
                    const endLocal = event.end.dateTime 
                      ? new Date(event.end.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                      : '';
                    
                    const score = event.alignmentScore || 50;
                    let borderTheme = 'border-l-4 border-l-gray-300';
                    let textTheme = 'text-gray-500';
                    let bgTheme = 'bg-gray-50/50';

                    if (event.category === 'deep_work') {
                      borderTheme = 'border-l-4 border-l-amber-500';
                      bgTheme = score >= 80 ? 'bg-amber-50/20' : 'bg-red-50/10';
                      textTheme = score >= 80 ? 'text-amber-700' : 'text-red-700';
                    } else if (event.category === 'creative') {
                      borderTheme = 'border-l-4 border-l-blue-500';
                      bgTheme = 'bg-blue-50/20';
                      textTheme = 'text-blue-700';
                    } else if (event.category === 'admin') {
                      borderTheme = 'border-l-4 border-l-emerald-500';
                      bgTheme = 'bg-emerald-50/20';
                      textTheme = 'text-emerald-700';
                    }

                    return (
                      <div 
                        key={event.id} 
                        className={`py-3.5 px-4 flex items-center justify-between ${bgTheme} ${borderTheme} transition hover:bg-gray-50/80`}
                      >
                        <div className="min-w-0 pr-4">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-gray-900 truncate max-w-sm">{event.summary}</span>
                            {event.category && event.category !== 'other' && (
                              <span className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-md ${
                                event.category === 'deep_work' ? 'bg-amber-100 text-amber-800' :
                                event.category === 'creative' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                              }`}>
                                {event.category.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-500 font-medium font-mono">
                            <Clock className="w-3 h-3 text-gray-400" />
                            <span>{startLocal} {endLocal && ` - ${endLocal}`}</span>
                          </div>
                          {event.description && (
                            <p className="text-[11px] text-gray-400 mt-1 truncate max-w-md italic">{event.description.replace(/\[.*?\]/g, '')}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {/* Compatibility Indicator */}
                          {event.category && event.category !== 'other' && (
                            <div className="text-right">
                              <span className={`text-xs font-extrabold ${
                                score >= 85 ? 'text-green-600' : score >= 60 ? 'text-amber-500' : 'text-red-500'
                              }`}>
                                {score}% Aligned
                              </span>
                              <span className="text-[9px] text-gray-400 block font-mono">Vibe Match</span>
                            </div>
                          )}
                          <button
                            onClick={() => handleDeleteEvent(event)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 border border-transparent rounded-lg cursor-pointer transition"
                            title="Delete calendar event"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Smart Task Ingest Form */}
            <div className="bg-white border border-gray-200 rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                <UserCheck className="w-5 h-5 text-indigo-600" />
                <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">Dynamic Concierge Agent Loop</h2>
              </div>

              <div className="space-y-4">
                {/* Textarea task input */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold text-gray-700 block">What is your task or goal?</label>
                  <div className="flex gap-2.5">
                    <textarea
                      value={taskInput}
                      onChange={(e) => setTaskInput(e.target.value)}
                      placeholder="e.g. Write comprehensive schema specifications for database migration, or Reply to all incoming invoices..."
                      rows={2}
                      className="flex-1 text-xs border border-gray-300 rounded-xl p-3 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none leading-relaxed shadow-2xs"
                      disabled={isAnalyzing}
                    />
                    <button
                      onClick={handleAnalyzeTask}
                      disabled={isAnalyzing || !taskInput.trim()}
                      className={`px-5 font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs border flex flex-col items-center justify-center gap-1 cursor-pointer transition duration-200 shrink-0 ${
                        isAnalyzing 
                          ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed' 
                          : 'bg-indigo-600 border-indigo-700 text-white hover:bg-indigo-700 shadow-md'
                      }`}
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw className="w-5 h-5 animate-spin text-gray-400" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-5 h-5 fill-indigo-200" />
                          <span>Vibe Check</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Force override category toggle */}
                <div className="flex items-center justify-between text-xs border-t border-b border-gray-100 py-3">
                  <div className="flex items-center gap-1 text-gray-600 font-semibold">
                    <Settings className="w-3.5 h-3.5 text-gray-400" />
                    <span>Task Category Override</span>
                  </div>
                  <div className="flex gap-1">
                    {(['auto', 'deep_work', 'creative', 'admin'] as const).map(cat => (
                      <button
                        key={cat}
                        onClick={() => setForceCategory(cat)}
                        className={`px-2.5 py-1 text-[10px] font-bold rounded-md uppercase border tracking-wider transition ${
                          forceCategory === cat
                            ? 'bg-gray-900 border-gray-900 text-white'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {cat === 'auto' ? 'Auto-Detect' : cat.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Templates Quick Click Row */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider font-mono">Suggested Scenarios</span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {[
                      { title: "Refactor database models", category: "deep_work", type: "Deep Work (High Energy)" },
                      { title: "Client sales call", category: "creative", type: "Creative / Social (Moderate)" },
                      { title: "Review pending invoices", category: "admin", type: "Admin / Light (Trough)" }
                    ].map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleLoadTemplate(item.title, item.category as any)}
                        disabled={isAnalyzing}
                        className="p-2 border border-gray-200 bg-gray-50/50 hover:bg-indigo-50/50 hover:border-indigo-300 transition text-left text-xs rounded-xl flex flex-col justify-between h-14"
                      >
                        <span className="text-[9px] font-extrabold text-indigo-700 tracking-wide uppercase leading-none">{item.type}</span>
                        <span className="text-gray-800 font-bold truncate block mt-1 w-full">{item.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            {/* Smart Suggested slot Panel */}
            {proposal && (
              <motion.div 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border border-gray-200 rounded-2xl shadow-md p-5 space-y-4"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-600" />
                    <h2 className="font-extrabold text-sm text-gray-900 uppercase tracking-wider">AI Scheduling Recommendation</h2>
                  </div>
                  <span className="text-[10px] bg-green-100 text-green-800 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    CIRCADIAN HARMONIZED
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Left segment: Category and Times */}
                  <div className="md:col-span-5 space-y-3">
                    <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-2">
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Task Categorization</div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-md ${
                          proposal.taskCategory === 'deep_work' ? 'bg-amber-100 text-amber-800' :
                          proposal.taskCategory === 'creative' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {proposal.taskCategory.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-mono font-semibold text-gray-500">{proposal.durationMinutes} minutes</span>
                      </div>
                    </div>

                    <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-1.5">
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Proposed Slot</div>
                      <div className="text-sm font-bold text-gray-900 font-mono">
                        {new Date(proposal.proposedStart).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                      </div>
                      <div className="text-xs font-bold text-indigo-700 font-mono flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {new Date(proposal.proposedStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(proposal.proposedEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right segment: Empathy coaching & confirmation */}
                  <div className="md:col-span-7 flex flex-col justify-between space-y-3">
                    <div className="text-xs text-gray-700 leading-relaxed bg-indigo-50/30 p-3.5 rounded-xl border border-indigo-100/30">
                      <p className="font-bold text-indigo-950 flex items-center gap-1 mb-1">
                        <Coffee className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Circadian Strategy Coaching</span>
                      </p>
                      {proposal.assistantComment}
                      <p className="mt-2 text-gray-600 italic border-t border-indigo-100/40 pt-2 text-[11px]">{proposal.reasoning}</p>
                    </div>

                    {/* Final scheduling action trigger */}
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        onClick={() => setProposal(null)}
                        className="px-4 py-2 text-xs font-bold text-gray-500 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl cursor-pointer transition"
                      >
                        Decline
                      </button>
                      <button
                        onClick={handleConfirmSchedule}
                        disabled={isScheduling}
                        className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs cursor-pointer transition flex items-center gap-2"
                      >
                        {isScheduling ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CalendarCheck className="w-4 h-4" />}
                        Confirm & Schedule
                      </button>
                    </div>
                  </div>
                </div>

                {/* Alternate Slots list if they want to reschedule */}
                {proposal.alternativeSlots && proposal.alternativeSlots.length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider block font-mono">Alternate Bio-Aligned Options</span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      {proposal.alternativeSlots.map((alt, idx) => {
                        const startStr = new Date(alt.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        const endStr = new Date(alt.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        return (
                          <button
                            key={idx}
                            onClick={() => handleApplyProposal(alt.start, alt.end)}
                            className="flex-1 p-2 border border-gray-200 hover:border-indigo-400 bg-gray-50 hover:bg-indigo-50/30 rounded-xl transition text-left cursor-pointer flex items-center justify-between"
                          >
                            <div>
                              <span className="text-[10px] font-bold text-gray-700 block">{alt.description}</span>
                              <span className="text-xs font-bold text-indigo-600 font-mono mt-0.5 block">{startStr} - {endStr}</span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

          </div>

        </div>
      )}

      {/* VIBE CHECK CONFIRMATION OVERLAY MODAL */}
      <AnimatePresence>
        {vibeCheckOpen && proposal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setVibeCheckOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            ></motion.div>
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white border border-gray-200 rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-5 overflow-hidden"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 bg-amber-50 rounded-2xl text-amber-600 flex items-center justify-center shrink-0 border border-amber-200">
                  <ShieldAlert className="w-7 h-7 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 tracking-tight uppercase">⚠️ Circadian Slump Mismatch</h3>
                  <p className="text-xs font-semibold text-amber-700 font-mono mt-0.5">VibeScheduler Guardrail Warning</p>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs text-amber-900 leading-relaxed space-y-2.5">
                <span className="font-extrabold block">Vibe check details:</span>
                <p>{proposal.vibeCheckWarning}</p>
                <p className="font-semibold text-[11px] text-amber-800">
                  Scheduling deep work during a slump might lead to fatigue, decreased cognitive output, and extended completion latency.
                </p>
              </div>

              <div className="space-y-2.5">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400 font-mono block">Recommended Core Loop Actions</span>
                <div className="space-y-2">
                  {/* Option 1: Move to Peak */}
                  {proposal.alternativeSlots && proposal.alternativeSlots[0] && (
                    <button
                      onClick={() => handleApplyProposal(proposal.alternativeSlots[0].start, proposal.alternativeSlots[0].end)}
                      className="w-full p-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl text-left transition cursor-pointer flex items-center justify-between shadow-xs"
                    >
                      <div>
                        <span className="block font-extrabold">Option 1: Slide to Peak Focus window (Recommended)</span>
                        <span className="block font-normal text-[11px] font-mono text-indigo-200 mt-0.5">
                          {new Date(proposal.alternativeSlots[0].start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(proposal.alternativeSlots[0].end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <ArrowRight className="w-4 h-4 shrink-0 text-indigo-200" />
                    </button>
                  )}

                  {/* Option 2: Override */}
                  <button
                    onClick={() => {
                      setVibeCheckOpen(false);
                      // proceed but bypass warning
                    }}
                    className="w-full p-3 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 font-semibold text-xs rounded-xl text-left transition cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <span className="block font-bold">Option 2: Ignore Warning (Force Overwrite)</span>
                      <span className="block font-normal text-[10px] text-gray-500 mt-0.5">I will double my caffeine intake to power through the slump.</span>
                    </div>
                    <Check className="w-4 h-4 shrink-0 text-gray-400" />
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => {
                    setVibeCheckOpen(false);
                    setProposal(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl cursor-pointer transition"
                >
                  Cancel Scheduling
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Simple decorative footer */}
      <footer className="bg-white border-t border-gray-200 py-6 mt-16 text-center text-xs text-gray-500 font-medium select-none">
        <div className="flex justify-center items-center gap-1.5 mb-1">
          <Zap className="w-3.5 h-3.5 text-indigo-600" />
          <span className="font-bold text-gray-700">VibeScheduler</span>
        </div>
        <p>© 2026 Google Cloud Intensive Project. All Rights Reserved.</p>
      </footer>

    </div>
  );
}

// Inline replacement of lock since import could fail or be missed
function Lock(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
