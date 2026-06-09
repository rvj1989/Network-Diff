import React, { useState, useEffect, useRef } from "react";
import { SingleFileDropzone } from "./components/DropZoneComponent";
import { MarkdownViewer } from "./components/MarkdownViewer";
import { ShieldCheck, Activity, AlertCircle, Loader2, Code2, Play, Palette, History, Database, Server, Lock, Layers, Download, Printer } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { ConfigAnalysisResponse, ApiError, AnalysisHistory } from "./types";
import { THEMES, ThemeMode } from "./theme";
import { cn } from "./lib/utils";

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('corporate-light');
  const [activeTab, setActiveTab] = useState<'review' | 'history'>('review');
  const [oldFile, setOldFile] = useState<File | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConfigAnalysisResponse | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  
  const [historyItems, setHistoryItems] = useState<AnalysisHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/history");
      if (!res.ok) {
         throw new Error(`Failed to load history (${res.status})`);
      }
      
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
         throw new Error("Server returned an invalid response. API might be offline.");
      }
      
      const data = await res.json();
      setHistoryItems(data.history || []);
    } catch (e: any) {
      console.error("Failed to load audit history:", e.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab]);

  const contentRef = useRef<HTMLDivElement>(null);

  const downloadPDF = async () => {
    if (!result?.analysis) return;
    
    setPdfLoading(true);

    try {
      // Dynamically import libraries to avoid slowing down initial load
      const [pdfMakeModule, pdfFontsModule, htmlToPdfmakeModule, markedModule] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('pdfmake/build/vfs_fonts'),
        import('html-to-pdfmake'),
        import('marked')
      ]);

      const pdfMake = pdfMakeModule.default || pdfMakeModule;
      const pdfFonts = pdfFontsModule.default || pdfFontsModule;
      const htmlToPdfmake = htmlToPdfmakeModule.default || htmlToPdfmakeModule;
      const { marked } = markedModule;

      // Assign fonts to pdfMake
      // @ts-ignore
      pdfMake.vfs = pdfFonts.pdfMake ? pdfFonts.pdfMake.vfs : pdfFonts.vfs;

      // Parse markdown to HTML string
      const rawHtml = await marked.parse(result.analysis);
      
      // html-to-pdfmake converts HTML string to pdfMake compatible layout objects
      const pdfMakeContent = (htmlToPdfmake as any)(rawHtml);
      
      const docDefinition = {
        content: pdfMakeContent,
        defaultStyle: {
          fontSize: 11,
          color: '#1e293b'
        },
        styles: {
          'html-h1': { fontSize: 24, bold: true, margin: [0, 15, 0, 10] },
          'html-h2': { fontSize: 20, bold: true, margin: [0, 12, 0, 8] },
          'html-h3': { fontSize: 16, bold: true, margin: [0, 10, 0, 6] },
          'html-h4': { fontSize: 14, bold: true, margin: [0, 8, 0, 4] },
          'html-p': { margin: [0, 0, 0, 10] },
          'html-ul': { margin: [0, 0, 0, 10] },
          'html-ol': { margin: [0, 0, 0, 10] },
          'html-li': { margin: [0, 2, 0, 2] },
          'html-pre': { 
            background: '#f8f9fa', 
            margin: [0, 10, 0, 10] 
          },
          'html-code': {
            background: '#f1f5f9',
            fontSize: 10,
          },
          'html-blockquote': { 
            italics: true, 
            margin: [15, 10, 15, 10], 
            color: '#475569' 
          }
        },
        pageSize: 'A4',
        pageMargins: [40, 40, 40, 40]
      };
      
      // @ts-ignore
      pdfMake.createPdf(docDefinition).download('Network-Config-Approval-Pack.pdf');
    } catch (e: any) {
      console.error("PDF generation failed:", e);
      alert("Failed to generate PDF. Check console for details.");
    } finally {
      setPdfLoading(false);
    }
  };

  const onDropOld = (f: File) => {
    setOldFile(f);
    if (result) setResult(null);
  };

  const onDropNew = (f: File) => {
    setNewFile(f);
    if (result) setResult(null);
  };

  const handleAnalyze = async () => {
    if (!oldFile || !newFile) {
      setError("Please upload both configuration files.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append("oldConfig", oldFile);
    formData.append("newConfig", newFile);

    try {
      const res = await fetch("/api/analyze-diff", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        let errMessage = `Server error (${res.status})`;
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errData = (await res.json()) as ApiError;
          errMessage = errData.message || errData.error || errMessage;
        } else {
          errMessage = `Server returned an unexpected response (${res.status}).`;
        }
        throw new Error(errMessage);
      }

      const successContentType = res.headers.get("content-type");
      if (!successContentType || !successContentType.includes("application/json")) {
        throw new Error("Server returned an invalid response format instead of JSON data.");
      }

      const data = (await res.json()) as ConfigAnalysisResponse;
      setResult(data);
      setOldFile(null);
      setNewFile(null);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setOldFile(null);
    setNewFile(null);
    setResult(null);
    setError(null);
  };

  const t = THEMES[theme];

  return (
    <div className={t.app}>
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12 relative w-full">
        
        {/* Header Region */}
        <header className="mb-8 text-center sm:text-left sm:flex sm:items-center sm:justify-between w-full">
          <div>
            <div className={cn(t.headerCard, "sm:mb-2")}>
              <ShieldCheck className={t.headerIcon} />
              <h1 className={t.headerTitle}>
                NetGuard AI  {/* Prod Reality Badges */}
              </h1>
            </div>
            <p className={cn(t.headerSub, "sm:mx-0 max-w-lg mt-1")}>
              Enterprise configuration analyzer.
            </p>
          </div>
          
          <div className="mt-6 sm:mt-0 flex gap-2">
            <button 
              onClick={() => setActiveTab('review')}
              className={cn("px-4 py-2 font-medium text-sm rounded-lg transition-all", activeTab === 'review' ? t.button : "bg-transparent text-slate-400 hover:text-slate-200")}
            >
              <Activity className="w-4 h-4 inline-block mr-2" />
              New Review
            </button>
            <button 
              onClick={() => setActiveTab('history')}
              className={cn("px-4 py-2 font-medium text-sm rounded-lg transition-all border border-transparent", activeTab === 'history' ? t.button : "bg-transparent text-slate-400 border-slate-700/50 hover:bg-slate-800 hover:text-slate-200")}
            >
              <History className="w-4 h-4 inline-block mr-2" />
              Audit Logs (SQLite)
            </button>
          </div>
        </header>

        {activeTab === 'review' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className={t.card}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <SingleFileDropzone 
                  label="Base Configuration (Old)" 
                  file={oldFile} 
                  onDropFile={onDropOld} 
                  customTheme={t.dropzone}
                />
                <SingleFileDropzone 
                  label="Target Configuration (New)" 
                  file={newFile} 
                  onDropFile={onDropNew} 
                  customTheme={t.dropzone}
                />
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }} 
                  animate={{ opacity: 1, y: 0 }}
                  className={t.errorBox}
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">{error}</p>
                </motion.div>
              )}

              <div className="mt-8 flex justify-center">
                <button
                  onClick={handleAnalyze}
                  disabled={!oldFile || !newFile || loading}
                  className={t.button}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing configs via Gemini & Checking Cache...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Generate Approval Pack</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Results Region */}
            <AnimatePresence mode="wait">
              {result && (
                <motion.div 
                  key="result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                >
                  {/* Approval Pack Panel */}
                  <div className={t.approvalPanel}>
                    <div className="flex items-center justify-between mb-6 border-b border-slate-700/50 pb-4">
                      <div className="flex items-center space-x-2">
                        <Activity className={t.approvalIcon} />
                        <h2 className={t.approvalTitle}>
                          Automated Approval Pack
                        </h2>
                      </div>
                      <div className="flex items-center space-x-3">
                        {result.cached && (
                          <span className="text-xs font-semibold bg-emerald-950/50 text-emerald-400 px-3 py-1 rounded-full border border-emerald-900">
                            ⚡ Cached
                          </span>
                        )}
                        <button
                          onClick={() => downloadPDF()}
                          disabled={pdfLoading}
                          className="flex items-center px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors disabled:opacity-50"
                        >
                          {pdfLoading ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
                          {pdfLoading ? "Preparing PDF..." : "Export PDF"}
                        </button>
                      </div>
                    </div>
                    <div className="max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                      <div ref={contentRef} className="p-2 sm:p-4 rounded-xl bg-slate-50/50 dark:bg-transparent">
                        <MarkdownViewer content={result.analysis} className={t.markdown} />
                      </div>
                    </div>
                  </div>

                  {/* Raw Diff Panel */}
                  <div className={t.diffPanel}>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <Code2 className="w-4 h-4 text-slate-400" />
                        <h2 className={t.diffTitle}>
                          Unified Diff
                        </h2>
                      </div>
                    </div>
                    <div className={t.diffInner}>
                      <pre className={t.diffPre}>
                        {result.patch}
                      </pre>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            {result && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-center pt-4 pb-12"
              >
                <button
                  onClick={handleReset}
                  className={t.resetBtn}
                >
                  Start new analysis
                </button>
              </motion.div>
            )}

          </motion.div>
        )}

        {/* Audit Logs tab */}
        {activeTab === 'history' && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={t.card}>
             <div className="flex items-center space-x-2 mb-6 border-b border-slate-700/50 pb-4">
                <Database className="w-5 h-5 text-blue-500" />
                <h2 className="text-lg font-semibold tracking-tight text-slate-200">
                  SQLite Database Audit Logs
                </h2>
              </div>
              
              {historyLoading ? (
                 <div className="flex flex-col items-center justify-center p-12 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mb-3" />
                    <p>Querying SQLite Database...</p>
                 </div>
              ) : historyItems.length === 0 ? (
                 <div className="text-center p-12 text-slate-500 border-2 border-dashed border-slate-800 rounded-xl">
                   <p>No analysis records found in database.</p>
                   <p className="text-sm mt-2 opacity-70">Run an analysis first to test persistence.</p>
                 </div>
              ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-400">
                      <thead className="text-xs uppercase bg-slate-800/50 text-slate-300">
                        <tr>
                            <th className="px-4 py-3 rounded-tl-lg">ID</th>
                            <th className="px-4 py-3">Old File</th>
                            <th className="px-4 py-3">New File</th>
                            <th className="px-4 py-3">Risk Severity</th>
                            <th className="px-4 py-3 rounded-tr-lg">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                         {historyItems.map((item) => (
                           <tr key={item.id} className="border-b border-slate-800 hover:bg-slate-800/30">
                              <td className="px-4 py-4 font-mono text-xs">{item.id.substring(0, 8)}...</td>
                              <td className="px-4 py-4">{item.old_filename}</td>
                              <td className="px-4 py-4">{item.new_filename}</td>
                              <td className="px-4 py-4">
                                {item.risk_severity.includes('Critical') ? <span className="text-red-500 font-bold">{item.risk_severity}</span> :
                                 item.risk_severity.includes('High') ? <span className="text-orange-500 font-medium">{item.risk_severity}</span> :
                                 <span className="text-emerald-400">{item.risk_severity}</span>}
                              </td>
                              <td className="px-4 py-4">{new Date(item.created_at).toLocaleString()}</td>
                           </tr>
                         ))}
                      </tbody>
                    </table>
                </div>
              )}
          </motion.div>
        )}

      </div>

    </div>
  );
}

