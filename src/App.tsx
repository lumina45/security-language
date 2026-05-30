/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  Shield, 
  Fingerprint, 
  Lock, 
  Scroll, 
  Activity, 
  Play, 
  Wand2, 
  Cpu, 
  CheckCircle, 
  AlertTriangle, 
  RotateCcw, 
  Key, 
  Terminal, 
  Sliders, 
  Globe, 
  FileCode,
  Copy,
  Plus,
  Compass,
  AlertOctagon,
  Zap
} from 'lucide-react';
import { tokenize } from './compiler/lexer';
import { Parser } from './compiler/parser';
import { VM } from './compiler/vm';
import { PYRA_TEMPLATES } from './compiler/templates';
import { ASTNode, VMState } from './types';

export default function App() {
  // Playground state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(PYRA_TEMPLATES[0].id);
  const [code, setCode] = useState<string>(PYRA_TEMPLATES[0].code);
  const [lineCount, setLineCount] = useState<number>(1);
  
  // Compiler / VM execution state
  const [lexerTokens, setLexerTokens] = useState<any[]>([]);
  const [astOutput, setAstOutput] = useState<ASTNode | null>(null);
  const [vmState, setVmState] = useState<VMState | null>(null);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [signatureApprovals, setSignatureApprovals] = useState<string[]>([]);
  const [compileStatus, setCompileStatus] = useState<'IDLE' | 'SUCCESS' | 'ERROR' | 'GATED'>('IDLE');
  const [compilationError, setCompilationError] = useState<string | null>(null);

  // Active side-primitives
  const [activePrimitive, setActivePrimitive] = useState<string>('IdentityStack');

  // AI-assisted panels
  const [aiExplanation, setAiExplanation] = useState<string>('');
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  
  const [aiAudit, setAiAudit] = useState<string>('');
  const [isAuditing, setIsAuditing] = useState<boolean>(false);

  const [aiGeneratorPrompt, setAiGeneratorPrompt] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Active workspace file
  const [activeWorkspaceFile, setActiveWorkspaceFile] = useState<string>('zero_trust.pyra');

  // Interactive custom network & file access simulation event
  const [customAccessAction, setCustomAccessAction] = useState<string>('network');
  const [customAccessResource, setCustomAccessResource] = useState<string>('payment-sec.internal');

  // Instantiate persistent Core VM state
  const vmRef = useRef<VM | null>(null);

  if (!vmRef.current) {
    vmRef.current = new VM();
  }

  // Update line counts on code change
  useEffect(() => {
    const lines = code.split('\n').length;
    setLineCount(lines);
  }, [code]);

  // Load preset template
  const loadTemplate = (id: string) => {
    const t = PYRA_TEMPLATES.find(x => x.id === id);
    if (t) {
      setSelectedTemplateId(id);
      setCode(t.code);
      setSignatureApprovals([]);
      if (vmRef.current) {
        vmRef.current.reset();
      }
      clearAiPanels();
      // Run compiler automatically
      setTimeout(() => triggerRun(t.code, []), 50);
    }
  };

  const clearAiPanels = () => {
    setAiExplanation('');
    setAiAudit('');
  };

  // Compile and run helper
  const triggerRun = (sourceCode: string, currentApprovals: string[]) => {
    if (!vmRef.current) return;
    
    setCompilationError(null);
    setCompileStatus('IDLE');

    try {
      // 1. Tokenize
      const tokens = tokenize(sourceCode);
      setLexerTokens(tokens);

      // 2. Parse Code
      const parser = new Parser(tokens);
      const ast = parser.parse();
      setAstOutput(ast);

      // 3. Reset VM State or maintain approvals
      vmRef.current.reset();
      
      // Transfer allowed approvals
      for (const actor of currentApprovals) {
        vmRef.current.approveGate(actor);
      }

      // 4. Run Code
      vmRef.current.run(ast);

      const nextState = vmRef.current.getState();
      setVmState({ ...nextState });

      if (nextState.securityViolation) {
        setCompileStatus('ERROR');
        setCompilationError(nextState.securityViolation);
      } else if (nextState.requiredApprovals && 
                 nextState.requiredApprovals.approvedBy.length < nextState.requiredApprovals.count) {
        setCompileStatus('GATED');
      } else {
        setCompileStatus('SUCCESS');
      }

    } catch (err: any) {
      setCompileStatus('ERROR');
      setCompilationError(err.message || String(err));
      // Capture VM fallback to keep showing state logs
      const nextState = vmRef.current.getState();
      setVmState({ ...nextState });
    }
  };

  // Run automatically at startup
  useEffect(() => {
    triggerRun(code, []);
  }, []);

  // Live real-time co-signature toggle simulation
  const toggleSignature = (actor: string) => {
    let nextApprovals = [...signatureApprovals];
    if (nextApprovals.includes(actor)) {
      nextApprovals = nextApprovals.filter(a => a !== actor);
    } else {
      nextApprovals.push(actor);
    }
    setSignatureApprovals(nextApprovals);
    triggerRun(code, nextApprovals);
  };

  // Simulate Custom Runtime Operations inside Active Sandbox
  const simulateSandboxEvent = () => {
    if (!vmRef.current || !vmState) return;
    vmRef.current.triggerSystemEvent(customAccessAction, customAccessResource, false);
    setVmState({ ...vmRef.current.getState() });
  };

  // --- AI Integration hooks ---

  const handleExplainCode = async () => {
    setIsExplaining(true);
    setAiExplanation('');
    try {
      const res = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (data.error) {
        setAiExplanation(`**Error**: ${data.error}`);
      } else {
        setAiExplanation(data.explanation || 'No explanation returned.');
      }
    } catch (err: any) {
      setAiExplanation(`**Error requesting details**: Could not parse code layout properly. Ensure the backend sandbox server is reachable.`);
    } finally {
      setIsExplaining(false);
    }
  };

  const handleAuditCode = async () => {
    setIsAuditing(true);
    setAiAudit('');
    try {
      const res = await fetch('/api/gemini/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (data.error) {
        setAiAudit(`**Error**: ${data.error}`);
      } else {
        setAiAudit(data.audit || 'No safety report generated.');
      }
    } catch (err: any) {
      setAiAudit(`**Audit Scan Alert**: Compliance connection to Gemini failed. Check settings & API credentials.`);
    } finally {
      setIsAuditing(false);
    }
  };

  const handleAiDraftGenerate = async () => {
    if (!aiGeneratorPrompt.trim()) return;
    setIsGenerating(true);
    try {
      const res = await fetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiGeneratorPrompt })
      });
      const data = await res.json();
      if (data.error) {
        alert(`Gemini prompt generation failed: ${data.error}`);
      } else if (data.result) {
        // Extract code block between ```pyra or ```
        let extracted = data.result;
        const match = data.result.match(/```(?:pyra)?([\s\S]*?)```/);
        if (match && match[1]) {
          extracted = match[1].trim();
        }
        setCode(extracted);
        setSignatureApprovals([]);
        // Auto compile generated output
        setTimeout(() => triggerRun(extracted, []), 100);
      }
    } catch (err) {
      alert(`Generator link error. Confirm API Key registration status.`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div id="cipherlang_app_root" className="w-full min-h-screen bg-[#020406] text-slate-300 font-mono flex flex-col overflow-x-hidden selection:bg-cyan-500/30 selection:text-cyan-200">
      
      {/* 1. TOP HEADER SECTION */}
      <header id="pyra_header" className="h-14 border-b border-white/10 bg-[#05080b] flex items-center justify-between px-6 shrink-0 shadow-2xl z-20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-cyan-500 rounded flex items-center justify-center text-[#020406] font-black tracking-tighter text-xl shadow-[0_0_15px_rgba(6,182,212,0.5)]">
            Ψ
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-widest text-white leading-none flex items-center gap-2">
              CIPHERLANG / PYRA
              <span className="text-[9px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 px-1 py-0.5 rounded">v1.0.4 Beta</span>
            </span>
            <span className="text-[10px] text-cyan-500 tracking-[0.16em] font-medium uppercase mt-0.5">
              ZERO-TRUST NATIVE INFRASTRUCTURE COMPILER
            </span>
          </div>
        </div>

        {/* Top active compliance feeds */}
        <div className="hidden md:flex gap-4 items-center text-[10px] font-bold text-slate-400 uppercase tracking-tight">
          <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/5 px-2.5 py-1 rounded border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.15)] animate-pulse">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
            POST-QUANTUM COMPLIANT
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-2.5 py-1 rounded border border-white/5">
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            SHA-3-512 SECURE
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-2.5 py-1 rounded border border-white/5">
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            FIPS 140-3 LEVEL 4
          </div>
        </div>
      </header>

      {/* 2. MAIN MIDDLE COMPILER SECTION */}
      <div id="pyra_main_viewport" className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        
        {/* LEFT SIDEBAR: Security primitives registry & workspace */}
        <aside id="pyra_left_sidebar" className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-white/5 bg-[#030508] flex flex-col p-4 shrink-0 gap-6">
          
          {/* Preset templates selector */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold flex items-center justify-between">
              <span>Security Templates</span>
              <Compass className="w-3 h-3 text-cyan-500" />
            </div>
            <div className="space-y-2">
              {PYRA_TEMPLATES.map(template => {
                const isActive = selectedTemplateId === template.id;
                return (
                  <button
                    key={template.id}
                    onClick={() => loadTemplate(template.id)}
                    className={`w-full text-left p-2.5 rounded border transition-all text-xs flex flex-col gap-1 cursor-pointer ${
                      isActive 
                        ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.1)]' 
                        : 'bg-white/[0.02] border-white/5 text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between w-full">
                      <span className="truncate">{template.title}</span>
                      <span className="text-[8px] opacity-75 uppercase px-1 rounded bg-white/5 text-[9px]">{template.category}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-normal line-clamp-2">
                      {template.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Security Primitives Registry Cards */}
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold flex items-center justify-between">
              <span>Core Language Engines</span>
              <Lock className="w-3 h-3 text-cyan-500" />
            </div>
            <div className="space-y-1 text-xs">
              {[
                { id: 'IdentityStack', name: 'Identity Engine & OIDC', desc: 'Secure ID-resolve registers', status: 'ACTIVE' },
                { id: 'EncryptionVault', name: 'Cryptographic Engine', desc: 'Hardware Hardened AES/KEM', status: 'STANDBY' },
                { id: 'AuditTrail', name: 'SHA-3 Integrity Ledger', desc: 'Pre-linked audit state chain', status: 'LIVE' },
                { id: 'PolicyEngine', name: 'Compliance Gate Guard', desc: 'Enforces signature thresholds', status: 'SECURE' }
              ].map(prim => (
                <div 
                  key={prim.id}
                  onClick={() => setActivePrimitive(prim.id)}
                  className={`group flex flex-col p-2 rounded transition-all cursor-pointer border ${
                    activePrimitive === prim.id 
                      ? 'bg-cyan-500/5 border-cyan-500/20 text-cyan-100' 
                      : 'border-transparent text-slate-400 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold tracking-tight text-slate-200">{prim.name}</span>
                    <span className={`text-[8px] px-1 py-0.5 rounded font-mono ${
                      prim.status === 'LIVE' || prim.status === 'ACTIVE' 
                        ? 'bg-emerald-500/10 text-emerald-400' 
                        : 'bg-white/5 text-slate-500'
                    }`}>{prim.status}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-normal mt-0.5">{prim.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Active compile status workspace tracker */}
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold">
              Active Compiler Files
            </div>
            <div className="space-y-1 text-xs">
              <div 
                onClick={() => setActiveWorkspaceFile('core.pyra')}
                className={`flex items-center gap-2 p-1.5 rounded cursor-pointer transition-colors ${
                  activeWorkspaceFile === 'core.pyra' ? 'text-cyan-400 font-bold bg-cyan-400/5' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode className="w-3.5 h-3.5 opacity-60" />
                <span>sys / core.pyra</span>
              </div>
              <div 
                onClick={() => setActiveWorkspaceFile('zero_trust.pyra')}
                className={`flex items-center gap-2 p-1.5 rounded cursor-pointer transition-colors ${
                  activeWorkspaceFile === 'zero_trust.pyra' ? 'text-cyan-400 font-bold bg-cyan-400/5' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                <span>workspace / zero_trust.pyra</span>
              </div>
              <div 
                onClick={() => setActiveWorkspaceFile('quantum.pyra')}
                className={`flex items-center gap-2 p-1.5 rounded cursor-pointer transition-colors ${
                  activeWorkspaceFile === 'quantum.pyra' ? 'text-cyan-400 font-bold bg-cyan-400/5' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode className="w-3.5 h-3.5 opacity-60" />
                <span>lib / quantum.pyra</span>
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER INTERACTIVE EDITOR & WORKSPACE */}
        <section id="pyra_editor_workspace" className="flex-1 flex flex-col bg-[#010203] border-b lg:border-b-0 border-white/5">
          
          {/* Editor Header Navigation Tabs */}
          <div className="h-10 border-b border-white/5 flex items-center justify-between px-4 bg-[#05070a]">
            <div className="flex items-center gap-2 text-[11px] font-bold text-cyan-500/90 py-1 border-b-2 border-cyan-500">
              <span className="w-2 h-2 bg-cyan-500 rounded-sm"></span>
              {activeWorkspaceFile}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => triggerRun(code, signatureApprovals)}
                className="bg-cyan-500 hover:bg-cyan-400 transition-colors text-[#020406] font-bold px-3 py-1 rounded text-xs flex items-center gap-1.5 shadow-[0_0_10px_rgba(6,182,212,0.3)] cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>COMPILE & RUN</span>
              </button>
            </div>
          </div>

          {/* Interactive Source Editor and Output visualizers */}
          <div className="flex-1 p-4 lg:p-6 font-mono text-sm relative overflow-hidden flex flex-col gap-4 bg-[radial-gradient(circle_at_50%_50%,rgba(6,182,212,0.025)_0%,transparent_100%)]">
            
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
              
              {/* Actual editor wrapper */}
              <div className="md:col-span-8 flex flex-col border border-white/5 bg-[#010204]/80 backdrop-blur-md rounded-lg overflow-hidden shadow-inner">
                
                {/* Editor status line */}
                <div className="flex items-center justify-between bg-[#040609] px-3 py-1 text-[11px] border-b border-white/5 text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Syntax: CipherLang Strict Standard Scheme</span>
                  </div>
                  <span>UTF-8</span>
                </div>

                <div className="flex-1 flex overflow-y-auto min-h-[350px]">
                  {/* Line Numbers column */}
                  <div className="text-slate-600 text-right select-none pr-3 pl-2 py-4 border-r border-white/5 text-xs bg-[#010203] text-right font-bold w-10">
                    {Array.from({ length: Math.max(12, lineCount) }).map((_, i) => (
                      <div key={i} className="h-5">{String(i + 1).padStart(2, '0')}</div>
                    ))}
                  </div>

                  {/* Textarea code container */}
                  <div className="flex-1 relative bg-transparent">
                    <textarea
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      spellCheck={false}
                      className="w-full h-full bg-transparent p-4 text-slate-200 focus:outline-none resize-none font-mono text-xs leading-5 border-none outline-0"
                    />
                  </div>
                </div>

                {/* AI prompt quick helper bar */}
                <div className="border-t border-white/5 bg-[#030508]/90 p-3 flex flex-col md:flex-row gap-2 items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 uppercase shrink-0 flex items-center gap-1">
                    <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                    AI Code Generator Prompt:
                  </span>
                  <div className="w-full flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="e.g., Generate an automated audit logger storing client ssn with AES"
                      value={aiGeneratorPrompt}
                      onChange={(e) => setAiGeneratorPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAiDraftGenerate();
                      }}
                      className="flex-1 bg-[#010203] border border-white/5 rounded px-2.5 py-1 text-[11px] focus:outline-none focus:border-cyan-500 text-slate-200 placeholder:text-slate-600"
                    />
                    <button
                      onClick={handleAiDraftGenerate}
                      disabled={isGenerating || !aiGeneratorPrompt.trim()}
                      className="bg-[#05080b] hover:bg-slate-800 disabled:opacity-50 text-cyan-400 hover:text-cyan-300 font-bold px-3 py-1 rounded text-[11px] border border-cyan-500/20 shadow-sm cursor-pointer whitespace-nowrap"
                    >
                      {isGenerating ? 'Drafting...' : 'Generate Code'}
                    </button>
                  </div>
                </div>
              </div>

              {/* VM State details panel */}
              <div className="md:col-span-4 flex flex-col gap-4">
                
                {/* Visual execution result status */}
                <div className="border border-white/5 bg-[#030508]/80 rounded-lg p-4 backdrop-blur-md shadow-lg">
                  <div className="text-[10px] text-cyan-500 font-black mb-3 tracking-widest uppercase flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                    Hardware Safety Engine
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between text-[11px] items-center">
                      <span className="text-slate-400">Zero-Knowledge Verification</span>
                      <span className={`font-bold ${compileStatus === 'ERROR' ? 'text-rose-500' : 'text-emerald-400'}`}>
                        {compileStatus === 'ERROR' ? 'FAILED' : 'PASSED'}
                      </span>
                    </div>
                    <div className="w-full h-1 bg-white/10 rounded overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-350 ${compileStatus === 'ERROR' ? 'w-1/3 bg-rose-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]' : 'w-full bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.5)]'}`}
                      />
                    </div>

                    <div className="flex justify-between text-[11px] items-center">
                      <span className="text-slate-400 text-xs">PQ Dilithium Entropy Source</span>
                      <span className="text-cyan-400 font-mono text-[10px] font-bold">99.98% High Assurance</span>
                    </div>
                    <div className="flex justify-between text-[11px] items-center">
                      <span className="text-slate-400 text-xs text-slate-500">Language Level Sandbox Status</span>
                      <span className={`text-[10px] rounded px-1.5 py-0.5 font-bold ${
                        vmState?.activeSandbox ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30' : 'bg-white/5 text-slate-500'
                      }`}>
                        {vmState?.activeSandbox ? 'SANDBOXED' : 'UNCONTAINED'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Role and permission authentication monitor */}
                <div id="auth_monitor" className="border border-white/5 bg-[#030508]/80 rounded-lg p-4 backdrop-blur-md shadow-lg flex-1 flex flex-col">
                  <div className="text-[10px] text-slate-500 font-bold mb-3 tracking-widest uppercase flex items-center justify-between">
                    <span>EXECUTION AUTHORIZATION</span>
                    <Fingerprint className="w-3.5 h-3.5 text-cyan-500" />
                  </div>
                  <div className="space-y-2 flex-1">
                    <div className="p-2.5 bg-[#010204] rounded border border-white/5 flex flex-col gap-1">
                      <span className="text-[9px] text-slate-600 font-bold uppercase tracking-tight">Active Cryptographic Context</span>
                      <div className="flex justify-between text-xs items-center">
                        <span className="text-white font-bold">{vmState?.currentActor || 'SYSTEM'}</span>
                        <span className="text-cyan-400 font-mono text-[10px] font-bold uppercase tracking-widest bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">
                          {vmState?.currentRole || 'SYSTEM_ROOT'}
                        </span>
                      </div>
                    </div>

                    {/* Integrated Signature Consent Gates visual box */}
                    {vmState?.requiredApprovals && (
                      <div className="p-3 bg-cyan-900/10 rounded-lg border border-cyan-500/20 mt-2">
                        <div className="flex items-center gap-1.5 text-cyan-300 font-bold text-xs">
                          <Key className="w-3.5 h-3.5 text-yellow-400" />
                          <span>SIGNATURE THRESHOLD LOCKED ({vmState.requiredApprovals.count} signature required)</span>
                        </div>
                        <p className="text-[10px] text-cyan-400/80 mt-1">
                          You must approve the transaction asAlice or Bob below to pass Dilithium security barriers:
                        </p>
                        
                        <div className="mt-3 space-y-2">
                          {vmState.requiredApprovals.coActors.map(actor => {
                            const isApproved = vmState.requiredApprovals?.approvedBy.includes(actor);
                            return (
                              <label 
                                key={actor}
                                className="flex items-center gap-2 text-xs text-slate-300 bg-white/[0.02] hover:bg-white/5 border border-white/5 p-1.5 rounded cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={isApproved}
                                  onChange={() => toggleSignature(actor)}
                                  className="accent-cyan-500 bg-slate-900 border-white/10 rounded"
                                />
                                <span className={`font-bold ${isApproved ? 'text-cyan-300' : 'text-slate-400'}`}>
                                  Authorize Dilithium Signee: {actor}
                                </span>
                                {isApproved && (
                                  <span className="text-[9px] text-emerald-400 ml-auto font-bold uppercase">SIGNED</span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>

            {/* Terminal simulation log readout panel */}
            <div className="border border-white/5 bg-[#030508]/90 rounded-lg overflow-hidden flex flex-col shrink-0 min-h-[140px]">
              <div className="bg-[#05080b] px-3 py-1.5 border-b border-white/5 flex items-center justify-between text-[11px] text-slate-500 font-bold font-mono">
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                  <span>STD_OUT: SECURE COMPILER CONSOLE OUTPUT</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-slate-400">VM RUNNING</span>
                </div>
              </div>

              <div className="p-3 font-mono text-[11px] leading-normal h-24 overflow-y-auto bg-black text-emerald-400 space-y-1">
                {vmState?.output.length === 0 ? (
                  <div className="text-slate-600 italic">// Console ready. No actions evaluated yet.</div>
                ) : (
                  vmState?.output.map((line, i) => (
                    <div 
                      key={i} 
                      className={`${
                        line.includes('SECURITY FAULT') || line.includes('VIOLATION') 
                          ? 'text-rose-500 font-bold' 
                          : line.includes('GATED') || line.includes('SUSPENDED') 
                          ? 'text-amber-400 font-bold' 
                          : 'text-cyan-300'
                      }`}
                    >
                      {line}
                    </div>
                  ))
                )}
                {compileStatus === 'ERROR' && compilationError && (
                  <div className="text-rose-500 font-bold mt-1 max-w-full">
                    [COMPILE ERROR]: {compilationError}
                  </div>
                )}
              </div>
            </div>

          </div>
        </section>

        {/* COMPREHENSIVE COMPLIANCE & SECURITY METRICS VIEW (RIGHT SIDEBAR) */}
        <aside id="pyra_right_sidebar" className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-white/5 bg-[#030508] flex flex-col shrink-0">
          <div className="p-4 border-b border-white/5 flex flex-col gap-4">
            
            {/* Interactive Compiler event log triggers */}
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold flex items-center justify-between">
                <span>SIMULATED OPERATIONS</span>
                <Sliders className="w-3 h-3 text-cyan-500" />
              </div>
              
              <div className="p-3 bg-white/[0.02] border border-white/5 rounded-lg space-y-2 text-xs">
                <p className="text-[10px] text-slate-500">
                  Simulate external attacks or network activity inside the active container to verify security intercept rules:
                </p>
                
                <div className="flex gap-2">
                  <select 
                    value={customAccessAction}
                    onChange={(e) => setCustomAccessAction(e.target.value)}
                    className="flex-1 bg-[#010203] border border-white/10 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none"
                  >
                    <option value="network">network</option>
                    <option value="file_access">file_access</option>
                  </select>
                  
                  <input 
                    type="text" 
                    value={customAccessResource}
                    onChange={(e) => setCustomAccessResource(e.target.value)}
                    className="flex-1 bg-[#010203] border border-white/10 rounded px-2 py-1 text-[11px] text-slate-300 focus:outline-none"
                  />
                </div>

                <button
                  onClick={simulateSandboxEvent}
                  className="w-full bg-[#05080b] hover:bg-slate-800 text-cyan-400 py-1 rounded text-[11px] font-bold border border-cyan-500/20 tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-cyan-400" />
                  TRIGGER ACTION EVENT
                </button>
              </div>
            </div>

            {/* Compliance Matrix list blocks */}
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold">
                COMPLIANCE MATRIX TARGETS
              </div>
              <div className="grid grid-cols-2 gap-2 text-[9px] font-bold tracking-tight">
                <div className="bg-emerald-500/10 text-emerald-400 p-2.5 rounded border border-emerald-500/20 text-center flex flex-col gap-0.5 justify-center">
                  <span>SOC2 TYPE II</span>
                  <span className="text-[8px] opacity-70">ENFORCED (CC6.x/7.x)</span>
                </div>
                <div className="bg-emerald-500/10 text-emerald-400 p-2.5 rounded border border-emerald-500/20 text-center flex flex-col gap-0.5 justify-center">
                  <span>GDPR COMPLIANT</span>
                  <span className="text-[8px] opacity-70">DATA ERASE POLICY</span>
                </div>
                <div className="bg-cyan-500/10 text-cyan-400 p-2.5 rounded border border-cyan-500/20 text-center flex flex-col gap-0.5 justify-center">
                  <span>FIPS 140-3 LEVEL 4</span>
                  <span className="text-[8px] opacity-70">ACTIVE PROTOCOL</span>
                </div>
                <div className="bg-white/5 text-slate-400 p-2.5 rounded border border-white/5 text-center flex flex-col gap-0.5 justify-center">
                  <span>NIST PQC STANDARDS</span>
                  <span className="text-[8px] opacity-70">ML-KEM / ML-DSA</span>
                </div>
              </div>
            </div>

            {/* Active compiler registers (Memory state visualizer) */}
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold">
                PHYSICAL CRYPTO REGISTER STACK
              </div>
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {(!vmState || Object.keys(vmState.memory).length === 0) ? (
                  <div className="text-center p-3 bg-white/[0.01] border border-white/5 rounded text-slate-500 text-[10px] italic">
                    Memory clean. No cryptographic allocations detected.
                  </div>
                ) : (
                  Object.values(vmState.memory).map((reg: any) => (
                    <div 
                      key={reg.name}
                      className={`p-2 rounded border text-[10px] flex flex-col gap-1 transition-colors ${
                        reg.isScrubbed 
                          ? 'bg-rose-500/5 border-rose-500/20 text-rose-300' 
                          : reg.isEncrypted 
                          ? 'bg-cyan-500/5 border-cyan-500/20 text-cyan-200' 
                          : 'bg-white/5 border-white/5 text-slate-400'
                      }`}
                    >
                      <div className="flex justify-between items-center font-bold">
                        <span className="truncate">{reg.name}</span>
                        <span className={`text-[8px] uppercase px-1 rounded ${
                          reg.isScrubbed ? 'bg-rose-500/20 text-rose-400' : 'bg-cyan-500/10 text-cyan-400'
                        }`}>
                          {reg.rawType}
                        </span>
                      </div>
                      
                      <div className="flex flex-col gap-0.5 text-[9px] font-mono select-all">
                        {reg.isScrubbed ? (
                          <div className="flex items-center gap-1 text-rose-400 font-bold">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>CORES SCRUBBED (0x00 Wiped)</span>
                          </div>
                        ) : (
                          <>
                            <div className="truncate"><span className="text-slate-500">Cipher:</span> {reg.ciphertext || 'PLAINTEXT'}</div>
                            <div className="truncate"><span className="text-slate-500">Raw Decrypted:</span> "{String(reg.decryptedValue)}"</div>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

          {/* AI INTERACTIVE COMPANION TAB CHANNELS */}
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
            <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold flex items-center justify-between">
              <span>Gemini AI Security Auditor</span>
              <Wand2 className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            </div>

            {/* AI Control Buttons row */}
            <div className="grid grid-cols-2 gap-2 shrink-0">
              <button
                onClick={handleExplainCode}
                disabled={isExplaining}
                className="bg-[#05080b] hover:bg-[#0c1219] disabled:opacity-50 text-cyan-400 px-3 py-1.5 rounded text-[11px] font-bold border border-cyan-500/20 flex items-center justify-center gap-1 shadow-sm cursor-pointer"
              >
                <Compass className="w-3 h-3" />
                {isExplaining ? 'Analyzing...' : 'Explain Code'}
              </button>
              
              <button
                onClick={handleAuditCode}
                disabled={isAuditing}
                className="bg-[#05080b] hover:bg-[#0c1219] disabled:opacity-50 text-amber-400 px-3 py-1.5 rounded text-[11px] font-bold border border-amber-500/20 flex items-center justify-center gap-1 shadow-sm cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                {isAuditing ? 'Auditing...' : 'Safety Audit'}
              </button>
            </div>

            {/* AI explanations visual layout renderer */}
            {(aiExplanation || isExplaining) && (
              <div className="p-3 bg-cyan-950/10 border border-cyan-500/20 rounded-lg text-xs leading-relaxed max-h-[300px] overflow-y-auto">
                <h4 className="font-bold text-cyan-400 mb-2 flex items-center gap-1 text-[11px]">
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  PARSED COMPILER ARCHITECTURE EXPLANATION
                </h4>
                {isExplaining ? (
                  <div className="flex items-center gap-2 text-slate-500 text-[11px] py-2 animate-pulse">
                    <span>Cryptographic parser tracing program blocks...</span>
                  </div>
                ) : (
                  <div className="text-slate-300 font-mono text-[10px] whitespace-pre-wrap leading-normal">
                    {aiExplanation}
                  </div>
                )}
              </div>
            )}

            {/* AI Audit reports list container */}
            {(aiAudit || isAuditing) && (
              <div className="p-3 bg-amber-950/5 border border-amber-500/25 rounded-lg text-xs leading-relaxed max-h-[300px] overflow-y-auto">
                <h4 className="font-bold text-amber-400 mb-2 flex items-center gap-1 text-[11px]">
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  IMMUTABLE COMPLIANCE AUDIT TRACE
                </h4>
                {isAuditing ? (
                  <div className="flex items-center gap-2 text-slate-500 text-[11px] py-1 animate-pulse">
                    <span>Scanning cryptographic memory states for FIPS 140-3...</span>
                  </div>
                ) : (
                  <div className="text-slate-300 font-mono text-[10px] whitespace-pre-wrap leading-normal">
                    {aiAudit}
                  </div>
                )}
              </div>
            )}

            {/* Active security audit log list (Ledger) */}
            <div className="flex-1 flex flex-col min-h-[200px]">
              <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-2 font-bold flex items-center justify-between">
                <span>REPLICATED QUANTUM LEDGER</span>
                <Scroll className="w-3 h-3 text-cyan-500" />
              </div>
              <div className="flex-1 bg-black/40 border border-white/5 rounded p-2.5 text-[9px] font-mono overflow-y-auto space-y-2 max-h-[250px]">
                {(!vmState || vmState.auditLogs.length === 0) ? (
                  <div className="text-slate-600 italic text-[10px]">// Empty audit logs.</div>
                ) : (
                  [...vmState.auditLogs].reverse().map((log, idx) => (
                    <div 
                      key={idx} 
                      className="pb-1.5 border-b border-white/[0.03] last:border-0"
                    >
                      <div className="flex justify-between items-center text-slate-500 font-bold">
                        <span>[{log.action}]</span>
                        <span className={log.status === 'VIOLATION' ? 'text-rose-500 font-black' : log.status === 'AUDITED' ? 'text-amber-400' : 'text-slate-400'}>
                          {log.status}
                        </span>
                      </div>
                      <p className="text-slate-300 my-0.5 leading-normal">{log.details}</p>
                      <div className="text-[8px] text-slate-600 truncate flex items-center justify-between">
                        <span>Sig ID: {log.integrityHash.substring(0, 18)}...</span>
                        <span>{log.actor} ({log.role})</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </aside>

      </div>

      {/* 3. HARDWARE TELEMETRY FOOTER */}
      <footer id="pyra_footer" className="h-8 border-t border-white/10 bg-[#05080b] flex items-center justify-between px-4 shrink-0 text-[10px] font-bold text-slate-600 shrink-0 select-none">
        <div className="flex gap-4 items-center">
          <span>CIPHERLANG / PYRA v1.0.4-STABLE</span>
          <span className="text-emerald-500 animate-pulse">● CRYPTO-KERNEL ONLINE</span>
        </div>
        <div className="hidden sm:flex gap-4 items-center uppercase tracking-wider text-[9px]">
          <span>COMPACT REPLICATED STATE MACHINE</span>
          <span>ZeroTrust v2.0-AE</span>
          <span className="bg-slate-800 px-2 text-slate-500 py-0.5 rounded">VIRTUAL COMPILER SANDBOX READY</span>
        </div>
      </footer>

    </div>
  );
}
