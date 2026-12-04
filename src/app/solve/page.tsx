'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Editor from '@monaco-editor/react';
import Sidebar from '@/components/Sidebar';
import { 
  LayoutDashboard, 
  Terminal, 
  BookMarked, 
  Settings, 
  LogOut, 
  Calendar as CalendarIcon,
  Play, 
  Send, 
  Loader2, 
  AlertCircle, 
  CheckCircle,
  XCircle,
  AlertTriangle,
  FileText,
  User,
  PanelLeftClose,
  ArrowLeft,
  ExternalLink,
  Plus,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Columns,
  Code2,
  Clock,
  Cpu,
  Timer
} from 'lucide-react';

interface TestCase {
  id: string;
  name: string;
  input: string;
  expectedOutput: string;
  actualOutput?: string;
  returnValue?: string;
  stderr?: string;
  compileOutput?: string;
  status?: 'ready' | 'running' | 'passed' | 'wrong_answer' | 'compilation_error' | 'runtime_error' | 'time_limit_exceeded';
  statusDescription?: string;
  time?: string;
  memory?: number;
}

interface FetchedProblem {
  platform: string;
  problemId: string;
  name: string;
  url: string;
  difficulty?: string;
  tags?: string[];
  points?: number;
  timeLimit?: string;
  memoryLimit?: string;
  statement?: string;
  codeSnippets?: Record<string, string>;
  sampleTestCases?: Array<{ id: number; name: string; input: string; expectedOutput: string }>;
}

const COMPETITIVE_TEMPLATES: Record<string, string> = {
  cpp: `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n    \n    // Write your solution here\n    \n    return 0;\n}`,
  python: `import sys\n\ndef solve():\n    # Read input from standard input\n    # input_data = sys.stdin.read().split()\n    pass\n\nif __name__ == "__main__":\n    solve()`,
  java: `import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner scanner = new Scanner(System.in);\n        \n        // Write your solution here\n        \n        scanner.close();\n    }\n}`,
  javascript: `const fs = require('fs');\n\nfunction main() {\n    const input = fs.readFileSync(0, 'utf-8');\n    // Write your solution here\n}\n\nmain();`,
};

const LEETCODE_DEFAULT_TEMPLATES: Record<string, string> = {
  cpp: `class Solution {\npublic:\n    // Solution method signature from problem\n};`,
  python: `class Solution:\n    # Solution method signature from problem\n    pass`,
  java: `class Solution {\n    // Solution method signature from problem\n}`,
  javascript: `/**\n * Solution function signature from problem\n */\nvar solution = function() {\n    \n};`,
};

const LANGUAGE_CONFIGS: Record<string, { name: string; id: string; monacoLang: string }> = {
  cpp: { name: 'C++ (GCC 9.2.0)', id: '75', monacoLang: 'cpp' },
  python: { name: 'Python (3.8.1)', id: '71', monacoLang: 'python' },
  java: { name: 'Java (OpenJDK 13.0.1)', id: '62', monacoLang: 'java' },
  javascript: { name: 'JavaScript (Node.js 12.14.0)', id: '93', monacoLang: 'javascript' },
};

function getStarterTemplate(targetPlatform: string, lang: string, problem?: FetchedProblem | null): string {
  if (targetPlatform === 'leetcode') {
    if (problem?.codeSnippets && problem.codeSnippets[lang]) {
      return problem.codeSnippets[lang];
    }
    return LEETCODE_DEFAULT_TEMPLATES[lang] || LEETCODE_DEFAULT_TEMPLATES.cpp;
  }
  return COMPETITIVE_TEMPLATES[lang] || COMPETITIVE_TEMPLATES.cpp;
}

export default function SolvePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);

  // Sidebar visibility state: open by default across all pages for global consistency
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // View modes: 'split' | 'editor-only' | 'problem-only'
  const [viewMode, setViewMode] = useState<'split' | 'editor-only' | 'problem-only'>('split');
  // Bottom panel tab: 'testcases' | 'submit'
  const [bottomTab, setBottomTab] = useState<'testcases' | 'submit'>('testcases');
  // Mobile tab: 'problem' | 'code' | 'testcases' | 'submit'
  const [mobileTab, setMobileTab] = useState<'problem' | 'code' | 'testcases' | 'submit'>('problem');

  // Problem Search / Navigation state
  const [platform, setPlatform] = useState('codeforces');
  const [problemId, setProblemId] = useState('');
  const [fetchingProblemInfo, setFetchingProblemInfo] = useState(false);
  const [fetchedProblem, setFetchedProblem] = useState<FetchedProblem | null>(null);

  // Editor and configuration states
  const [langKey, setLangKey] = useState('cpp');
  const [code, setCode] = useState(COMPETITIVE_TEMPLATES.cpp);
  const [fontSize, setFontSize] = useState(13);
  const [copiedCode, setCopiedCode] = useState(false);

  // Platform switch confirmation modal
  const [pendingPlatformChange, setPendingPlatformChange] = useState<string | null>(null);

  // Test Cases State
  const [testCases, setTestCases] = useState<TestCase[]>([
    {
      id: 'tc-1',
      name: 'Test Case 1',
      input: '',
      expectedOutput: '',
      status: 'ready',
    }
  ]);
  const [activeTestCaseId, setActiveTestCaseId] = useState<string>('tc-1');

  // Execution states
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [overallExecutionResult, setOverallExecutionResult] = useState<{
    statusType: 'passed' | 'failed' | 'compilation_error' | 'runtime_error' | 'time_limit';
    statusDescription: string;
    passedCount: number;
    totalCount: number;
    time: string;
    memory: number;
    sandbox: boolean;
  } | null>(null);

  // Layout Resizer State (Interactive Split-Pane)
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(40);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Messages
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const editorRef = useRef<any>(null);

  // Handle horizontal resizable split-pane between problem panel and main workspace
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !splitContainerRef.current) return;
      const containerRect = splitContainerRef.current.getBoundingClientRect();
      const containerWidth = containerRect.width;
      if (containerWidth <= 0) return;

      const offsetX = e.clientX - containerRect.left;
      // Minimum widths: Left panel ~280px, Main workspace ~450px
      const minLeftPx = 280;
      const minRightPx = 450;
      const clampedX = Math.max(minLeftPx, Math.min(offsetX, containerWidth - minRightPx));
      const newPercent = (clampedX / containerWidth) * 100;
      setLeftWidthPercent(newPercent);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  useEffect(() => {
    // Load session
    const loadSession = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          if (res.status === 401) {
            router.push('/login');
            return;
          }
          throw new Error('Failed to load user session');
        }
        const data = await res.json();
        setUserData(data.user);
      } catch (err: any) {
        setError(err.message || 'Error initializing page');
      } finally {
        setLoading(false);
      }
    };
    loadSession();
  }, [router]);

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  // Check if code has been modified from standard templates
  const isCodeModified = (currentCode: string, currentPlatform: string, lang: string, problem: FetchedProblem | null) => {
    const defaultTemplate = getStarterTemplate(currentPlatform, lang, problem);
    const normCurrent = currentCode.trim().replace(/\r\n/g, '\n');
    const normDefault = defaultTemplate.trim().replace(/\r\n/g, '\n');
    return normCurrent !== normDefault && normCurrent.length > 0;
  };

  // Handle platform change with user confirmation if code is modified
  const handlePlatformSelect = (newPlatform: string) => {
    if (newPlatform === platform) return;

    if (isCodeModified(code, platform, langKey, fetchedProblem)) {
      setPendingPlatformChange(newPlatform);
    } else {
      applyPlatformChange(newPlatform);
    }
  };

  const applyPlatformChange = (newPlatform: string) => {
    setPlatform(newPlatform);
    setPendingPlatformChange(null);
    const newTemplate = getStarterTemplate(newPlatform, langKey, null);
    setCode(newTemplate);
    setFetchedProblem(null);
    setProblemId('');
    setTestCases([{
      id: 'tc-1',
      name: 'Test Case 1',
      input: '',
      expectedOutput: '',
      status: 'ready',
    }]);
    setActiveTestCaseId('tc-1');
    setOverallExecutionResult(null);
  };

  const handleLanguageChange = (newLang: string) => {
    setLangKey(newLang);
    const newTemplate = getStarterTemplate(platform, newLang, fetchedProblem);
    setCode(newTemplate);
  };

  const handleResetTemplate = () => {
    if (confirm('Reset code editor to default template? Unsaved modifications will be lost.')) {
      setCode(getStarterTemplate(platform, langKey, fetchedProblem));
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  // Fetch Problem Details
  const handleFetchProblemInfo = async (e?: React.FormEvent, customPlatform?: string, customId?: string) => {
    if (e) e.preventDefault();
    const activePlatform = customPlatform || platform;
    const activeProblemId = (customId || problemId).trim();

    if (!activeProblemId) {
      setError('Please enter a Problem ID.');
      return;
    }

    // LeetCode numeric problem number validation
    if (activePlatform === 'leetcode') {
      const isNumeric = /^\d+$/.test(activeProblemId);
      if (!isNumeric || parseInt(activeProblemId, 10) <= 0) {
        setError('Enter a valid LeetCode problem number (e.g. 1, 2, 15, 100).');
        return;
      }
    }

    setError('');
    setSuccess('');
    setFetchingProblemInfo(true);

    try {
      const res = await fetch(
        `/api/problems/fetch-info?platform=${encodeURIComponent(activePlatform)}&problemId=${encodeURIComponent(activeProblemId)}`
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Problem not found on ${activePlatform}. Please check the ID.`);
      }

      setFetchedProblem(data);
      setPlatform(activePlatform);
      setProblemId(activeProblemId);

      // Auto-load starter template for LeetCode if snippets exist
      if (activePlatform === 'leetcode' && data.codeSnippets) {
        const snippet = data.codeSnippets[langKey] || data.codeSnippets.cpp || data.codeSnippets.python;
        if (snippet) {
          setCode(snippet);
        }
      }

      // Auto-populate official sample test cases
      if (data.sampleTestCases && data.sampleTestCases.length > 0) {
        const loadedCases: TestCase[] = data.sampleTestCases.map((tc: any, index: number) => ({
          id: `tc-${index + 1}`,
          name: tc.name || `Sample Case ${index + 1}`,
          input: tc.input || '',
          expectedOutput: tc.expectedOutput || '',
          status: 'ready',
        }));
        setTestCases(loadedCases);
        setActiveTestCaseId(loadedCases[0].id);
      }

      setSuccess(`Loaded "${data.name}" from ${data.platform || activePlatform}!`);
    } catch (err: any) {
      setError(err.message || 'Error fetching problem details.');
    } finally {
      setFetchingProblemInfo(false);
    }
  };

  // Add custom test case
  const handleAddTestCase = () => {
    const newId = `tc-${Date.now()}`;
    const newCaseNum = testCases.length + 1;
    const newCase: TestCase = {
      id: newId,
      name: `Test Case ${newCaseNum}`,
      input: '',
      expectedOutput: '',
      status: 'ready',
    };
    setTestCases([...testCases, newCase]);
    setActiveTestCaseId(newId);
  };

  // Delete test case
  const handleDeleteTestCase = (idToDelete: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (testCases.length <= 1) {
      setTestCases([{
        id: 'tc-1',
        name: 'Test Case 1',
        input: '',
        expectedOutput: '',
        status: 'ready'
      }]);
      setActiveTestCaseId('tc-1');
      return;
    }
    const updated = testCases.filter(tc => tc.id !== idToDelete);
    setTestCases(updated);
    if (activeTestCaseId === idToDelete) {
      setActiveTestCaseId(updated[0].id);
    }
  };

  // Update active test case inputs
  const updateActiveTestCase = (field: 'input' | 'expectedOutput', value: string) => {
    setTestCases(prev => prev.map(tc => {
      if (tc.id === activeTestCaseId) {
        return { ...tc, [field]: value, status: 'ready', actualOutput: undefined, returnValue: undefined };
      }
      return tc;
    }));
  };

  // Run Test Cases via Real Execution Engine
  const handleRunTests = async () => {
    setError('');
    setSuccess('');
    setRunning(true);
    setOverallExecutionResult(null);

    // Clear previous results and set running state
    setTestCases(prev => prev.map(tc => ({
      ...tc,
      status: 'running',
      actualOutput: undefined,
      returnValue: undefined,
      stderr: undefined,
      compileOutput: undefined,
    })));

    try {
      const selectedLang = LANGUAGE_CONFIGS[langKey];
      const decode = (str: string | null) => (str ? Buffer.from(str, 'base64').toString('utf8') : '');

      let passedCount = 0;
      let hasCompilationError = false;
      let hasTimeLimit = false;
      let hasRuntimeError = false;
      let maxTime = '0.00';
      let maxMemory = 0;
      let isSandbox = false;

      const updatedTestCases = await Promise.all(
        testCases.map(async (tc) => {
          try {
            const res = await fetch('/api/test-runner', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sourceCode: Buffer.from(code).toString('base64'),
                languageId: selectedLang.id,
                stdin: tc.input ? Buffer.from(tc.input).toString('base64') : null,
                expectedOutput: tc.expectedOutput ? Buffer.from(tc.expectedOutput).toString('base64') : null,
                platform: platform,
                problemId: problemId,
              }),
            });

            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || 'Execution request failed');
            }

            const stdout = decode(data.stdout);
            const stderr = decode(data.stderr);
            const compileOutput = decode(data.compile_output);
            const returnValue = data.returnValue ? decode(data.returnValue) : undefined;
            const time = data.time || '0.00';
            const memory = data.memory || 0;
            if (data.sandbox) isSandbox = true;

            if (parseFloat(time) > parseFloat(maxTime)) maxTime = time;
            if (memory > maxMemory) maxMemory = memory;

            // Determine verdict
            let tcStatus: TestCase['status'] = 'passed';
            let statusDesc = 'PASSED';

            if (data.status?.id === 6 || compileOutput) {
              tcStatus = 'compilation_error';
              hasCompilationError = true;
              statusDesc = 'COMPILATION ERROR';
            } else if (data.status?.id === 5) {
              tcStatus = 'time_limit_exceeded';
              hasTimeLimit = true;
              statusDesc = 'TIME LIMIT EXCEEDED';
            } else if (data.status?.id === 11 || (stderr && !returnValue && !stdout)) {
              tcStatus = 'runtime_error';
              hasRuntimeError = true;
              statusDesc = 'RUNTIME ERROR';
            } else if (data.status?.id === 4) {
              tcStatus = 'wrong_answer';
              statusDesc = 'WRONG ANSWER';
            } else if (data.status?.id === 3) {
              tcStatus = 'passed';
              passedCount++;
              statusDesc = 'PASSED';
            } else {
              tcStatus = 'passed';
              passedCount++;
              statusDesc = 'PASSED';
            }

            return {
              ...tc,
              actualOutput: returnValue || stdout,
              returnValue,
              stderr,
              compileOutput,
              status: tcStatus,
              statusDescription: statusDesc,
              time,
              memory,
            };
          } catch (err: any) {
            hasRuntimeError = true;
            return {
              ...tc,
              status: 'runtime_error' as const,
              statusDescription: 'EXECUTION ERROR',
              stderr: err.message || 'Execution error',
            };
          }
        })
      );

      setTestCases(updatedTestCases);

      // Compute overall status summary
      let overallType: 'passed' | 'failed' | 'compilation_error' | 'runtime_error' | 'time_limit' = 'passed';
      let overallDesc = 'ALL TEST CASES PASSED';

      if (hasCompilationError) {
        overallType = 'compilation_error';
        overallDesc = 'COMPILATION ERROR';
      } else if (hasTimeLimit) {
        overallType = 'time_limit';
        overallDesc = 'TIME LIMIT EXCEEDED';
      } else if (hasRuntimeError && passedCount === 0) {
        overallType = 'runtime_error';
        overallDesc = 'RUNTIME ERROR';
      } else if (passedCount === testCases.length) {
        overallType = 'passed';
        overallDesc = 'ALL TEST CASES PASSED';
      } else {
        overallType = 'failed';
        const failedCount = testCases.length - passedCount;
        overallDesc = `${failedCount} OF ${testCases.length} TEST CASES FAILED`;
      }

      setOverallExecutionResult({
        statusType: overallType,
        statusDescription: overallDesc,
        passedCount,
        totalCount: testCases.length,
        time: maxTime,
        memory: maxMemory,
        sandbox: isSandbox,
      });

      setBottomTab('testcases');
    } catch (err: any) {
      setError(err.message || 'Test execution failed');
      setTestCases(prev => prev.map(tc => ({ ...tc, status: 'runtime_error', statusDescription: 'EXECUTION ERROR' })));
    } finally {
      setRunning(false);
    }
  };

  // Keyboard shortcut: Ctrl+Enter / Cmd+Enter runs tests
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRunTests();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [code, langKey, testCases, platform]);

  // Assisted Submit Handler
  const handleAssistedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const targetProblemId = problemId.trim();
    if (!targetProblemId) {
      setError('Please enter a Problem ID before submitting.');
      return;
    }

    let resolvedName = fetchedProblem?.name || targetProblemId;
    let resolvedUrl = fetchedProblem?.url || '';

    // Auto-fetch problem details if not already fetched
    if (!resolvedUrl) {
      setFetchingProblemInfo(true);
      try {
        const infoRes = await fetch(
          `/api/problems/fetch-info?platform=${platform}&problemId=${encodeURIComponent(targetProblemId)}`
        );
        const infoData = await infoRes.json();
        if (!infoRes.ok) throw new Error(infoData.error || 'Failed to resolve problem URL.');
        resolvedName = infoData.name || targetProblemId;
        resolvedUrl = infoData.url || '';
        setFetchedProblem(infoData);
      } catch (err: any) {
        setError(err.message || 'Could not resolve problem URL. Please check the ID.');
        setFetchingProblemInfo(false);
        return;
      } finally {
        setFetchingProblemInfo(false);
      }
    }

    setSubmitting(true);

    try {
      // 1. Record attempt in database
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          problemId: targetProblemId,
          problemName: resolvedName,
          problemUrl: resolvedUrl,
          language: LANGUAGE_CONFIGS[langKey].name,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to log submission attempt');
      }

      // 2. Dispatch event to browser extension companion
      const eventDetails = {
        code,
        platform,
        problemId: targetProblemId,
        problemUrl: resolvedUrl,
        language: langKey,
      };

      window.dispatchEvent(
        new CustomEvent('stageSubmission', { detail: eventDetails })
      );

      console.log('Staging solution for Chrome extension:', eventDetails);
      setSuccess('Solution successfully staged! Opening problem page in a new tab...');

      // 3. Open target URL in new window
      if (resolvedUrl) {
        setTimeout(() => {
          window.open(resolvedUrl, '_blank');
        }, 800);
      }
    } catch (err: any) {
      setError(err.message || 'Assisted submit staging failed');
    } finally {
      setSubmitting(false);
    }
  };

  const activeTestCase = testCases.find(tc => tc.id === activeTestCaseId) || testCases[0];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-violet-500" />
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-zinc-950 text-zinc-100 flex overflow-hidden font-sans select-none relative">
      
      {/* ── Platform Switch Confirmation Modal ─────────────────── */}
      {pendingPlatformChange && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">Replace Code Template?</h3>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Changing platform to <strong className="text-violet-400 capitalize">{pendingPlatformChange}</strong> will replace the current starter template with the {pendingPlatformChange} interface. Your current modifications in the editor may be lost.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setPendingPlatformChange(null)}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => applyPlatformChange(pendingPlatformChange)}
                className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold transition-colors shadow-md shadow-violet-600/20"
              >
                Continue & Replace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Slideable Sidebar Navigation ────────────────────────── */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* ── Main Full-Screen Coding Workspace ───────────────────── */}
      <div className="flex-1 flex flex-col h-full min-w-0 bg-zinc-950 overflow-hidden">
        
        {/* ── Top Workspace Action Bar ──────────────────────────── */}
        <header className="h-14 border-b border-zinc-900 bg-zinc-950/80 px-4 flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            {/* Sidebar Toggle Button */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={sidebarOpen ? "Hide navigation sidebar" : "Show navigation sidebar"}
              className="flex items-center gap-2 px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-lg text-xs font-medium transition-all border border-zinc-800 shadow-sm shrink-0"
              title={sidebarOpen ? "Hide navigation sidebar" : "Show navigation sidebar"}
            >
              {sidebarOpen ? (
                <>
                  <PanelLeftClose className="w-4 h-4 text-violet-400" />
                  <span className="hidden sm:inline">Hide Nav</span>
                </>
              ) : (
                <>
                  <ArrowLeft className="w-4 h-4 text-violet-400" />
                  <span className="hidden sm:inline">Navigation</span>
                </>
              )}
            </button>

            {/* Quick Breadcrumb */}
            <Link
              href="/dashboard"
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors hidden md:inline shrink-0"
              title="Return to Dashboard"
            >
              Dashboard /
            </Link>

            <div className="flex items-center gap-2 min-w-0 truncate">
              <h1 className="text-sm font-bold text-white tracking-tight truncate">
                Solve & Submit
              </h1>

              {/* Active Problem Badge */}
              {fetchedProblem && (
                <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 bg-violet-950/40 border border-violet-800/40 rounded-full text-violet-300 text-[11px] font-medium truncate">
                  <span className="capitalize font-semibold text-violet-200">{fetchedProblem.platform}:</span>
                  <span className="truncate max-w-[180px]">{fetchedProblem.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Controls: View mode toggles & Run Tests Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* View Mode Switcher (Desktop) */}
            <div className="hidden lg:flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('split')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'split' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Split View (Problem & Editor)"
              >
                <Columns className="w-3.5 h-3.5 text-violet-400" />
                <span>Split</span>
              </button>
              <button
                onClick={() => setViewMode('editor-only')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'editor-only' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Editor Focus View"
              >
                <Code2 className="w-3.5 h-3.5 text-violet-400" />
                <span>Editor Only</span>
              </button>
              <button
                onClick={() => setViewMode('problem-only')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'problem-only' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Problem Statement Focus"
              >
                <FileText className="w-3.5 h-3.5 text-violet-400" />
                <span>Problem Only</span>
              </button>
            </div>

            {/* Run All Tests Button in Header */}
            <button
              onClick={handleRunTests}
              disabled={running}
              aria-label="Run all test cases"
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold transition-all shadow-md shadow-violet-600/20 active:scale-95 shrink-0"
            >
              {running ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Running Tests...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Run Tests</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Global Alert Banners */}
        {error && (
          <div className="bg-rose-500/10 border-b border-rose-500/20 text-rose-400 px-4 py-2 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-rose-400 hover:text-rose-200 text-xs">✕</button>
          </div>
        )}

        {success && (
          <div className="bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-400 px-4 py-2 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
            <button onClick={() => setSuccess('')} className="text-emerald-400 hover:text-emerald-200 text-xs">✕</button>
          </div>
        )}

        {/* Mobile Navigation Tabs */}
        <div className="lg:hidden flex border-b border-zinc-900 bg-zinc-950 px-2 shrink-0">
          <button
            onClick={() => setMobileTab('problem')}
            className={`flex-1 py-2 text-xs font-medium border-b-2 text-center transition-colors ${
              mobileTab === 'problem' ? 'border-violet-500 text-violet-400' : 'border-transparent text-zinc-400'
            }`}
          >
            Problem
          </button>
          <button
            onClick={() => setMobileTab('code')}
            className={`flex-1 py-2 text-xs font-medium border-b-2 text-center transition-colors ${
              mobileTab === 'code' ? 'border-violet-500 text-violet-400' : 'border-transparent text-zinc-400'
            }`}
          >
            Editor
          </button>
          <button
            onClick={() => setMobileTab('testcases')}
            className={`flex-1 py-2 text-xs font-medium border-b-2 text-center transition-colors ${
              mobileTab === 'testcases' ? 'border-violet-500 text-violet-400' : 'border-transparent text-zinc-400'
            }`}
          >
            Test Cases ({testCases.length})
          </button>
          <button
            onClick={() => setMobileTab('submit')}
            className={`flex-1 py-2 text-xs font-medium border-b-2 text-center transition-colors ${
              mobileTab === 'submit' ? 'border-violet-500 text-violet-400' : 'border-transparent text-zinc-400'
            }`}
          >
            Submit
          </button>
        </div>

        {/* ── Main Workspace Body ───────────────────────────────── */}
        <div 
          ref={splitContainerRef}
          className={`flex-1 flex min-h-0 min-w-0 overflow-hidden relative ${
            isDragging ? 'cursor-col-resize select-none' : ''
          }`}
        >
          
          {/* ── LEFT COLUMN: Problem Navigator & Statement ────────── */}
          <section 
            aria-label="Problem Statement and Details"
            style={viewMode === 'split' ? { width: `${leftWidthPercent}%` } : undefined}
            className={`flex flex-col border-r border-zinc-900 bg-zinc-950/60 overflow-hidden h-full min-h-0 shrink-0 ${
              viewMode === 'split' ? '' :
              viewMode === 'problem-only' ? 'w-full' : 'hidden'
            } ${mobileTab === 'problem' ? 'flex' : 'hidden lg:flex'}`}
          >
            {/* Problem Search Bar */}
            <div className="p-3.5 border-b border-zinc-900 bg-zinc-950/80 shrink-0">
              <form onSubmit={handleFetchProblemInfo} className="space-y-2.5">
                <div className="grid grid-cols-12 gap-2">
                  {/* Platform Selector */}
                  <div className="col-span-4 sm:col-span-4">
                    <label htmlFor="platform-select" className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      Platform
                    </label>
                    <select
                      id="platform-select"
                      aria-label="Select coding platform"
                      value={platform}
                      onChange={(e) => handlePlatformSelect(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 font-medium focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                    >
                      <option value="codeforces">Codeforces</option>
                      <option value="leetcode">LeetCode</option>
                      <option value="codechef">CodeChef</option>
                    </select>
                  </div>

                  {/* Problem ID Input */}
                  <div className="col-span-8 sm:col-span-8">
                    <label htmlFor="problem-id-input" className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      Problem ID
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="problem-id-input"
                        aria-label="Problem Identifier"
                        type="text"
                        required
                        value={problemId}
                        onChange={(e) => setProblemId(e.target.value)}
                        placeholder={
                          platform === 'codeforces' ? 'e.g. 158-A' :
                          platform === 'leetcode' ? 'e.g. 1' :
                          'e.g. START01'
                        }
                        className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 font-mono"
                      />
                      <button
                        type="submit"
                        disabled={fetchingProblemInfo || !problemId}
                        aria-label="Fetch problem details"
                        className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 active:scale-95"
                      >
                        {fetchingProblemInfo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Fetch</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* Problem Statement Content Area with Independent Vertical Scrollbar */}
            <div className="flex-1 overflow-y-auto min-h-0 p-4 space-y-4 text-xs leading-relaxed text-zinc-300">
              {fetchedProblem ? (
                <div className="space-y-4">
                  {/* Problem Title & Meta Header */}
                  <div className="space-y-2 border-b border-zinc-900 pb-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-violet-400">
                          {fetchedProblem.platform} • {fetchedProblem.problemId}
                        </span>
                        <h2 className="text-base sm:text-lg font-bold text-white mt-0.5 tracking-tight">
                          {fetchedProblem.name}
                        </h2>
                      </div>
                      {fetchedProblem.url && (
                        <a
                          href={fetchedProblem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-indigo-400 hover:text-indigo-300 rounded-lg text-[11px] font-medium border border-zinc-800 transition-colors shrink-0"
                          title="Open original problem in new tab"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {/* Tags & Badges */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {fetchedProblem.difficulty && (
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          fetchedProblem.difficulty.toLowerCase() === 'easy' || parseInt(fetchedProblem.difficulty) < 1200
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : fetchedProblem.difficulty.toLowerCase() === 'medium' || parseInt(fetchedProblem.difficulty) < 1800
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          {fetchedProblem.difficulty}
                        </span>
                      )}

                      {fetchedProblem.timeLimit && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded text-[10px]">
                          <Clock className="w-3 h-3 text-zinc-500" />
                          <span>{fetchedProblem.timeLimit}</span>
                        </span>
                      )}

                      {fetchedProblem.memoryLimit && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded text-[10px]">
                          <Cpu className="w-3 h-3 text-zinc-500" />
                          <span>{fetchedProblem.memoryLimit}</span>
                        </span>
                      )}

                      {fetchedProblem.tags && fetchedProblem.tags.slice(0, 4).map((tag, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-zinc-900/80 text-zinc-400 border border-zinc-800/80 rounded text-[10px]">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Render Problem Statement */}
                  {fetchedProblem.statement ? (
                    <div 
                      className="prose prose-invert prose-xs max-w-none text-zinc-300 space-y-3 leading-relaxed [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_pre]:bg-zinc-900 [&_pre]:p-2.5 [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-zinc-800 [&_pre]:font-mono [&_code]:bg-zinc-900 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-violet-300 [&_strong]:text-white"
                      dangerouslySetInnerHTML={{ __html: fetchedProblem.statement }}
                    />
                  ) : (
                    <div className="space-y-3 text-zinc-400">
                      <p>Problem details loaded for <strong className="text-white">{fetchedProblem.name}</strong>.</p>
                      <p className="text-[11px] text-zinc-500">
                        Use the original problem link above to read full problem statements, images, and diagrams on {fetchedProblem.platform}.
                      </p>
                    </div>
                  )}

                  {/* Sample Test Cases Summary */}
                  {fetchedProblem.sampleTestCases && fetchedProblem.sampleTestCases.length > 0 && (
                    <div className="border-t border-zinc-900 pt-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                          Sample Test Cases ({fetchedProblem.sampleTestCases.length})
                        </span>
                        <span className="text-[10px] text-emerald-400 font-medium">✓ Auto-Loaded in Test Runner</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Empty State Guidance */
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
                  <div className="w-12 h-12 bg-violet-600/10 border border-violet-500/20 rounded-2xl flex items-center justify-center text-violet-400 shadow-inner">
                    <Terminal className="w-6 h-6" />
                  </div>
                  <div className="max-w-xs space-y-1.5">
                    <h3 className="text-sm font-bold text-white">Load a Problem</h3>
                    <p className="text-xs text-zinc-400">
                      Select a platform and enter a Problem ID to fetch the problem statement, sample tests, and stage your submission.
                    </p>
                  </div>

                  {/* Quick Try Presets */}
                  <div className="w-full space-y-2 pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Quick Examples</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <button
                        onClick={() => {
                          setPlatform('codeforces');
                          setProblemId('158-A');
                          handleFetchProblemInfo(undefined, 'codeforces', '158-A');
                        }}
                        className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-left transition-colors"
                      >
                        <p className="text-[10px] text-violet-400 font-bold uppercase">Codeforces</p>
                        <p className="text-xs text-white font-medium">158-A</p>
                      </button>

                      <button
                        onClick={() => {
                          setPlatform('leetcode');
                          setProblemId('1');
                          handleFetchProblemInfo(undefined, 'leetcode', '1');
                        }}
                        className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-left transition-colors"
                      >
                        <p className="text-[10px] text-amber-400 font-bold uppercase">LeetCode</p>
                        <p className="text-xs text-white font-medium">1</p>
                      </button>

                      <button
                        onClick={() => {
                          setPlatform('codechef');
                          setProblemId('START01');
                          handleFetchProblemInfo(undefined, 'codechef', 'START01');
                        }}
                        className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg text-left transition-colors"
                      >
                        <p className="text-[10px] text-indigo-400 font-bold uppercase">CodeChef</p>
                        <p className="text-xs text-white font-medium">START01</p>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ── Interactive Horizontal Split Divider ─────────────────── */}
          {viewMode === 'split' && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize problem and editor panels"
              onMouseDown={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              className={`hidden lg:flex items-center justify-center w-2 hover:w-2 bg-zinc-900/90 hover:bg-violet-600 active:bg-violet-600 transition-colors cursor-col-resize shrink-0 z-20 group relative select-none border-x border-zinc-900 ${
                isDragging ? 'bg-violet-600 ring-2 ring-violet-500/50' : ''
              }`}
              title="Drag to resize panels"
            >
              {/* Visual Handle Grip */}
              <div className="flex flex-col gap-1 items-center justify-center pointer-events-none opacity-40 group-hover:opacity-100">
                <span className="w-0.5 h-3.5 rounded-full bg-zinc-400 group-hover:bg-white" />
              </div>
            </div>
          )}

          {/* ── RIGHT COLUMN: Code Editor & Multi-Test Execution ── */}
          <section 
            aria-label="Coding Workspace and Test Runner"
            style={viewMode === 'split' ? { width: `${100 - leftWidthPercent}%` } : undefined}
            className={`flex-1 flex flex-col min-w-0 min-h-0 h-full bg-zinc-950 overflow-y-auto ${
              viewMode === 'problem-only' ? 'hidden' : 'flex'
            } ${mobileTab !== 'problem' ? 'flex' : 'hidden lg:flex'}`}
          >
            {/* ── Top Editor Header Toolbar ──────────────────────── */}
            <div className="h-11 px-4 border-b border-zinc-900 bg-zinc-950 flex items-center justify-between shrink-0 sticky top-0 z-10">
              {/* Left: Language Selector */}
              <div className="flex items-center gap-2">
                <label htmlFor="editor-lang-select" className="text-xs font-semibold text-zinc-400 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-violet-400" />
                  <span>Language:</span>
                </label>
                <select
                  id="editor-lang-select"
                  aria-label="Select programming language"
                  value={langKey}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1 text-xs text-white font-medium focus:outline-none focus:border-violet-500"
                >
                  <option value="cpp">C++ (GCC 9.2.0)</option>
                  <option value="python">Python 3 (3.8.1)</option>
                  <option value="java">Java (OpenJDK 13.0.1)</option>
                  <option value="javascript">JavaScript (Node.js 12.14.0)</option>
                </select>

                {/* Platform Mode Indicator */}
                <span className="hidden sm:inline-block px-2 py-0.5 bg-zinc-900 text-zinc-400 border border-zinc-800 rounded text-[10px] font-mono capitalize">
                  {platform === 'leetcode' ? 'Function Interface' : 'Competitive cin/cout'}
                </span>
              </div>

              {/* Right: Reset, Copy, Font size tools */}
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Editor Font Size"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="bg-zinc-900 border border-zinc-800 rounded px-1.5 py-1 text-[11px] text-zinc-300 focus:outline-none"
                  title="Font Size"
                >
                  <option value={12}>12px</option>
                  <option value={13}>13px</option>
                  <option value={14}>14px</option>
                  <option value={16}>16px</option>
                </select>

                <button
                  onClick={handleResetTemplate}
                  className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 rounded-lg transition-colors text-xs"
                  title="Reset to default template"
                  aria-label="Reset Code Template"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1 px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded text-xs transition-colors"
                  title="Copy code to clipboard"
                  aria-label="Copy code"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-[10px] text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span className="text-[10px]">Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* ── Monaco Code Editor Container ──────────────────── */}
            <div className={`h-[440px] lg:h-[480px] min-h-[360px] shrink-0 min-w-0 relative bg-zinc-950 overflow-hidden ${isDragging ? 'pointer-events-none' : ''}`}>
              <Editor
                height="100%"
                language={LANGUAGE_CONFIGS[langKey].monacoLang}
                theme="vs-dark"
                value={code}
                onChange={(value) => setCode(value || '')}
                onMount={(editor) => { editorRef.current = editor; }}
                options={{
                  fontFamily: 'Fira Code, Menlo, Monaco, Consolas, Courier New, monospace',
                  fontSize: fontSize,
                  lineNumbers: 'on',
                  roundedSelection: true,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  minimap: { enabled: false },
                  padding: { top: 8, bottom: 8 },
                  cursorBlinking: 'smooth',
                  renderLineHighlight: 'all',
                  wordWrap: 'off',
                  scrollbar: {
                    vertical: 'visible',
                    horizontal: 'visible',
                    useShadows: false,
                    verticalScrollbarSize: 9,
                    horizontalScrollbarSize: 9,
                    alwaysConsumeMouseWheel: false,
                  },
                }}
              />
            </div>

            {/* ── Editor Action Bar ─────────────────────────────── */}
            <div className="h-10 px-4 border-t border-b border-zinc-900 bg-zinc-950 flex items-center justify-between shrink-0 text-xs">
              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="font-medium text-zinc-400">Ready</span>
                </span>
                <span className="hidden sm:inline text-zinc-600">•</span>
                <span className="hidden sm:inline text-zinc-500">Press <kbd className="px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-[10px] font-mono text-zinc-300">Ctrl + Enter</kbd> to run</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleRunTests}
                  disabled={running}
                  aria-label="Execute Sample Tests"
                  className="flex items-center gap-1.5 px-3 py-1 bg-violet-600 hover:bg-violet-500 disabled:bg-violet-800 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold transition-all shadow-md shadow-violet-600/20 active:scale-95"
                >
                  {running ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Running Tests...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Run Sample Test</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* ── BOTTOM WORKSPACE: Accessible Multi-Test Cases & Assisted Submit ── */}
            <div className="min-h-[340px] bg-zinc-950 flex flex-col shrink-0">
              {/* Bottom Tab Bar */}
              <div className="h-10 border-b border-zinc-900 bg-zinc-950/90 px-3 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setBottomTab('testcases')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      bottomTab === 'testcases'
                        ? 'bg-zinc-900 text-white border border-zinc-800 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Terminal className="w-3.5 h-3.5 text-violet-400" />
                    <span>Test Cases ({testCases.length})</span>
                  </button>

                  <button
                    onClick={() => setBottomTab('submit')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      bottomTab === 'submit'
                        ? 'bg-zinc-900 text-white border border-zinc-800 shadow-sm'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Assisted Submit</span>
                  </button>
                </div>

                {/* Overall Execution Status Banner */}
                {overallExecutionResult && bottomTab === 'testcases' && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className={`px-2.5 py-0.5 rounded-md font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      overallExecutionResult.statusType === 'passed'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : overallExecutionResult.statusType === 'compilation_error'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : overallExecutionResult.statusType === 'time_limit'
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {overallExecutionResult.statusType === 'passed' && <CheckCircle className="w-3.5 h-3.5" />}
                      {overallExecutionResult.statusType === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                      {overallExecutionResult.statusType === 'compilation_error' && <AlertTriangle className="w-3.5 h-3.5" />}
                      {overallExecutionResult.statusType === 'runtime_error' && <AlertCircle className="w-3.5 h-3.5" />}
                      {overallExecutionResult.statusType === 'time_limit' && <Timer className="w-3.5 h-3.5" />}
                      <span>{overallExecutionResult.statusDescription}</span>
                    </span>
                    <span className="text-zinc-500 hidden sm:inline">
                      Time: <strong className="text-zinc-300">{overallExecutionResult.time}s</strong> • Memory: <strong className="text-zinc-300">{overallExecutionResult.memory}KB</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Tab 1: Test Cases Execution Panel */}
              {bottomTab === 'testcases' && (
                <div className="flex flex-col min-h-0 bg-zinc-950">
                  {/* Test Case Tab Selector */}
                  <div className="px-3 py-1.5 border-b border-zinc-900 bg-zinc-950 flex items-center gap-1.5 overflow-x-auto shrink-0">
                    {testCases.map((tc) => {
                      const isActive = tc.id === activeTestCaseId;
                      return (
                        <div
                          key={tc.id}
                          onClick={() => setActiveTestCaseId(tc.id)}
                          className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs cursor-pointer border transition-all ${
                            isActive
                              ? 'bg-zinc-900 border-zinc-700 text-white font-semibold shadow-sm'
                              : 'bg-zinc-950 border-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50'
                          }`}
                        >
                          {/* Test Case Status Icon */}
                          {tc.status === 'passed' && <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          {tc.status === 'wrong_answer' && <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                          {tc.status === 'compilation_error' && <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          {tc.status === 'runtime_error' && <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                          {tc.status === 'time_limit_exceeded' && <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          {tc.status === 'running' && <Loader2 className="w-3.5 h-3.5 text-violet-400 animate-spin shrink-0" />}
                          {tc.status === 'ready' && <span className="w-2 h-2 rounded-full bg-zinc-600 shrink-0" />}

                          <span>{tc.name}</span>

                          {/* Delete button (if more than 1 case) */}
                          {testCases.length > 1 && (
                            <button
                              onClick={(e) => handleDeleteTestCase(tc.id, e)}
                              className="text-zinc-600 hover:text-rose-400 p-0.5 rounded transition-colors ml-1"
                              title="Remove test case"
                              aria-label={`Remove ${tc.name}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    {/* Add Test Case Button */}
                    <button
                      onClick={handleAddTestCase}
                      aria-label="Add new test case"
                      className="flex items-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-lg text-xs font-medium transition-colors shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Case</span>
                    </button>
                  </div>

                  {/* Active Test Case Detail Columns (Input / Expected / Actual) */}
                  <div className="p-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Input Column */}
                    <div className="flex flex-col space-y-1">
                      <div className="flex items-center justify-between">
                        <label htmlFor="testcase-input" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          Input ({platform === 'leetcode' ? 'Parameters' : 'stdin'})
                        </label>
                      </div>
                      <textarea
                        id="testcase-input"
                        aria-label="Test case standard input"
                        value={activeTestCase.input}
                        onChange={(e) => updateActiveTestCase('input', e.target.value)}
                        placeholder={
                          platform === 'leetcode' 
                            ? 'e.g. nums = [2,7,11,15], target = 9' 
                            : 'Enter standard input (stdin)...'
                        }
                        className="h-32 w-full p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 resize-none overflow-auto whitespace-pre"
                      />
                    </div>

                    {/* Expected Output Column */}
                    <div className="flex flex-col space-y-1">
                      <div className="flex items-center justify-between">
                        <label htmlFor="testcase-expected" className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          Expected Output
                        </label>
                      </div>
                      <textarea
                        id="testcase-expected"
                        aria-label="Expected test case output"
                        value={activeTestCase.expectedOutput}
                        onChange={(e) => updateActiveTestCase('expectedOutput', e.target.value)}
                        placeholder={
                          platform === 'leetcode'
                            ? 'e.g. [0,1]'
                            : 'Expected output to compare against...'
                        }
                        className="h-32 w-full p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl font-mono text-xs text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 resize-none overflow-auto whitespace-pre"
                      />
                    </div>

                    {/* Actual Output Column */}
                    <div className="flex flex-col space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                          Actual Output
                        </span>
                        {/* Case Verdict Badge */}
                        {activeTestCase.status && activeTestCase.status !== 'ready' && (
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                            activeTestCase.status === 'passed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            activeTestCase.status === 'wrong_answer' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                            activeTestCase.status === 'compilation_error' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            activeTestCase.status === 'time_limit_exceeded' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                            activeTestCase.status === 'running' ? 'bg-violet-500/10 text-violet-400 border border-violet-500/20' :
                            'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                            {activeTestCase.status === 'passed' && <CheckCircle className="w-3 h-3" />}
                            {activeTestCase.status === 'wrong_answer' && <XCircle className="w-3 h-3" />}
                            {activeTestCase.status === 'compilation_error' && <AlertTriangle className="w-3 h-3" />}
                            {activeTestCase.status === 'time_limit_exceeded' && <Timer className="w-3 h-3" />}
                            {activeTestCase.status === 'running' && <Loader2 className="w-3 h-3 animate-spin" />}
                            {activeTestCase.status === 'runtime_error' && <AlertCircle className="w-3 h-3" />}
                            <span>{activeTestCase.statusDescription || activeTestCase.status}</span>
                          </span>
                        )}
                      </div>

                      <div className="min-h-32 w-full p-2.5 bg-zinc-900/90 border border-zinc-800 rounded-xl font-mono text-xs text-zinc-200 overflow-auto whitespace-pre">
                        {activeTestCase.status === 'running' ? (
                          <div className="flex items-center gap-2 text-violet-400 text-xs py-4 justify-center">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Executing test case...</span>
                          </div>
                        ) : activeTestCase.actualOutput !== undefined ? (
                          activeTestCase.actualOutput || <span className="text-zinc-600 italic">(Empty output)</span>
                        ) : (
                          <span className="text-zinc-600 italic">Run code to see execution output</span>
                        )}

                        {/* Stderr display */}
                        {activeTestCase.stderr && (
                          <div className="mt-2 p-2 bg-rose-950/20 border border-rose-900/30 rounded text-rose-400 text-[11px]">
                            <p className="font-bold text-[10px] uppercase text-rose-500">Standard Error / Logs:</p>
                            <pre className="whitespace-pre overflow-x-auto mt-0.5 max-h-40 overflow-y-auto">{activeTestCase.stderr}</pre>
                          </div>
                        )}

                        {/* Compilation Error log */}
                        {activeTestCase.compileOutput && (
                          <div className="mt-2 p-2 bg-amber-950/20 border border-amber-900/30 rounded text-amber-400 text-[11px]">
                            <p className="font-bold text-[10px] uppercase text-amber-500">Compilation Error Log:</p>
                            <pre className="whitespace-pre overflow-x-auto mt-0.5 max-h-40 overflow-y-auto">{activeTestCase.compileOutput}</pre>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Assisted Submit Staging Panel */}
              {bottomTab === 'submit' && (
                <div className="p-4 bg-zinc-950">
                  <form onSubmit={handleAssistedSubmit} className="max-w-2xl space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                          Target Platform
                        </label>
                        <select
                          value={platform}
                          onChange={(e) => handlePlatformSelect(e.target.value)}
                          className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500"
                        >
                          <option value="codeforces">Codeforces</option>
                          <option value="leetcode">LeetCode</option>
                          <option value="codechef">CodeChef</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                          Problem ID
                        </label>
                        <input
                          type="text"
                          required
                          value={problemId}
                          onChange={(e) => setProblemId(e.target.value)}
                          placeholder={
                            platform === 'codeforces' ? 'e.g. 158-A' :
                            platform === 'leetcode' ? 'e.g. 1' :
                            'e.g. START01'
                          }
                          className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-violet-500"
                        />
                      </div>
                    </div>

                    {/* Staging preview */}
                    <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 text-[11px]">Selected Language:</span>
                        <span className="text-zinc-200 font-semibold">{LANGUAGE_CONFIGS[langKey].name}</span>
                      </div>
                      {fetchedProblem && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-zinc-500 text-[11px]">Problem Name:</span>
                            <span className="text-violet-300 font-medium">{fetchedProblem.name}</span>
                          </div>
                          {fetchedProblem.url && (
                            <div className="flex items-center justify-between">
                              <span className="text-zinc-500 text-[11px]">Target URL:</span>
                              <a href={fetchedProblem.url} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline truncate max-w-[280px]">
                                {fetchedProblem.url}
                              </a>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-95"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Staging Solution...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>Stage & Open Submit Page</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
