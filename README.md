# 🐻 VibeScheduler: Biological Energy-Aware Personal Concierge Agent

> **A submission for Kaggle’s 5-Day AI Agents Intensive Vibe Coding Capstone Project (Concierge Track)**

VibeScheduler is an advanced, privacy-first personal assistant that connects to your **Google Calendar API** to automatically assess, align, and organize your schedules according to your biological circadian rhythm (Chronotypes). By performing proactive **"Vibe Checks"** before any task is booked, VibeScheduler ensures you never attempt high-concentration deep work during a natural low-energy slump or wasting premium focus slots on mundane administrative tasks.

---

## 🗺️ Kaggle Submission Portfolio & Capstone Writeup

This document serves as our official **Kaggle Writeup** and codebase guide, demonstrating the application of core agentic patterns, biological chronobiology, secure third-party authentication integration, and fail-safe local sandbox runtimes.

### 1. The Pitch: Problem, Solution, and Value

#### 🔴 The Problem Statement
In our high-demand modern work culture, calendars are treated as chronological containers of equal-value hours. We schedule tasks based on simple opening slots rather than human energy capacity. This leads to:
* **Circadian Friction**: Attempting heavy algorithmic code refactoring or strategic analysis at 2 PM during a natural post-prandial cognitive slump.
* **Peak Energy Dilution**: Wasting precious morning focus windows replying to routine administrative emails or filing invoices.
* **Severe Cognitive Burnout**: Back-to-back high-intensity meetings booked without consideration of an individual's biological recovery windows.

#### 🟢 The Solution (Why AI Agents?)
A standard static calendar is purely reactive; it doesn't understand context or biology. **VibeScheduler** acts as a proactive **Concierge Agent**. 

By knowing your specific biological chronotype (**Bear, Lion, Wolf, or Dolphin**), VibeScheduler assesses the linguistic intent of your task descriptions, maps them to corresponding energy categories (**Deep Work, Creative/Social, Admin**), cross-checks your live calendar availability, and negotiates the optimal scheduling slots with you.

#### 🏆 Value to Users
Users regain authority over their biological battery. High-focus work is reserved for high-focus windows, administrative low-energy work is tucked neatly into natural slumps, and warning signals ("Vibe Checks") are triggered dynamically when scheduling conflicts with biology occur.

---

## 🏗️ Technical Architecture & Agent Flow

The VibeScheduler agentic loop consists of five key steps:

```
[ User Input / Task Description ]
               │
               ▼
┌──────────────────────────────┐
│  Biological Clock Assessment │  <-- Check active Chronotype (Bear, Lion, Wolf, Dolphin)
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│   Calendar Conflict Check    │  <-- Query Google Calendar REST API for the targeted day
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│   Gemini Cognitive Agent     │  <-- Assess task category, bio-alignment, and draft slot suggestions
└──────────────┬───────────────┘
               │
               ├─────────────────────────────────────────┐
               ▼ (Low-Energy Conflict Detected)          ▼ (Perfect Bio-Alignment)
┌──────────────────────────────┐                         │
│     🚨 Vibe-Check Prompt     │                         │
│ "Schedule Deep Work at 2 PM?"│                         │
└──────────────┬───────────────┘                         │
               ├──────────────────┐                      │
        [Accept recommendation] [Force anyway]           │
               │                  │                      │
               ▼                  ▼                      ▼
┌────────────────────────────────────────────────────────┐
│               Schedule & Confirm Event                 │
│      Google Calendar API  ||  Offline Sandbox Store     │
└────────────────────────────────────────────────────────┘
```

---

## 🎯 Key Course Concepts Demonstrated

To fulfill Kaggle's evaluation criteria, VibeScheduler explicitly incorporates the following major concepts from the 5-Day Intensive course:

### 1. Server-Side Concierge Agent with Gemini API (ADK Concept)
VibeScheduler uses the official `@google/genai` TypeScript SDK on the server side (`server.ts`) to analyze the semantic intent of tasks. 
* **Linguistic Categorization**: The model parses natural phrases like *"Write database schema specifications and setup cloud indices"* and correctly maps them to `"deep_work"`, recommending a 90-minute block.
* **Structured JSON Outputs**: We enforce rigid type compliance using Gemini's schema parameters to guarantee consistent, reliable scheduler performance without parsing errors.

### 2. Workspace Integration & Google Calendar API (MCP & Tool Execution)
VibeScheduler implements real-world Google OAuth flows and REST API interactions.
* **OAuth Scopes**: Requests `https://www.googleapis.com/auth/calendar` and `https://www.googleapis.com/auth/calendar.events` scopes dynamically via Firebase client.
* **Live Sync**: Retrieves real-time events for any targeted date, analyzes scheduling conflicts, and creates rich events containing biological coaching instructions in the calendar description.
* **Reliable Failbacks**: Includes a fully functional rule-based scheduler and an **Offline Sandbox mode** to allow judges to test the core agent completely offline without authentication bottlenecks.

### 3. Concierge Safety & PII Security Features
In alignment with the **Concierge Track** focus on data privacy:
* **Token Protection**: Credentials and OAuth access tokens are held strictly in-memory within the client application. They are never logged, persisted on public servers, or shared with third parties.
* **Secure Sandbox**: Users can completely evaluate the application using the local sandbox database, keeping absolute privacy over their official calendars.
* **Deletion Transparency**: We enforce explicit window confirmation modals containing irreversible data warnings before deleting any calendar block, protecting users from accidental data loss.

---

## 📂 File Structure

* `/server.ts` - Production-ready Express full-stack server integrating the Gemini `GoogleGenAI` model and custom chronotype analysis endpoint.
* `/src/App.tsx` - High-fidelity React single-screen responsive interface, incorporating:
  * Interactive 24-hour SVG biological wave tracker.
  * Real-time sync diagnostic calculations.
  * Interactive "Vibe Check" intervention dialogs.
  * Integration controls for the official Google Calendar API.
* `/src/firebase.ts` - Firebase Client SDK initializer configuring Google OAuth scopes.
* `/metadata.json` - Frame permission settings and major applet capabilities.
* `/package.json` - Build configuration compiling full-stack TypeScript into bundled, performant `dist/server.cjs` via `esbuild`.

---

## ⚙️ How to Run & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Environment Secrets
Create a `.env` file at your root containing your Gemini API key (or use the built-in biological rule-based fallback if no key is supplied):
```env
GEMINI_API_KEY=your-gemini-api-key-here
```

### 3. Run Development Server
Boot the live preview on port 3000 using Vite and our Express TypeScript runtime:
```bash
npm run dev
```

### 4. Build for Production Deployment
Bundles client-side assets and compiles your full-stack TypeScript backend into a highly optimized, standalone CommonJS binary:
```bash
npm run build
npm start
```

---

## 🔒 Security & Best Practices

1. **No Hardcoded Keys**: All credentials are kept in process environments and `.env.example`.
2. **Strict Scope Minimization**: We only request active calendar permissions required for operations, avoiding broad personal workspace access.
3. **No Database Leaks**: No personal calendar details are stored in intermediate databases. Information is streamed directly from Google client side.
