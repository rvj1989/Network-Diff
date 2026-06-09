export type ThemeMode = 'corporate-light';

export const THEMES: Record<ThemeMode, any> = {
  'corporate-light': {
    app: 'min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 transition-colors duration-300',
    headerCard: 'inline-flex items-center justify-center space-x-3 mb-4 p-3 bg-white rounded-2xl shadow-sm border border-slate-200/60 transition-colors duration-300',
    headerIcon: 'w-8 h-8 text-blue-600',
    headerTitle: 'text-2xl font-bold tracking-tight text-slate-900',
    headerSub: 'text-slate-500 max-w-xl mx-auto text-sm md:text-base leading-relaxed',
    card: 'bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6 md:p-8 transition-colors duration-300',
    button: 'inline-flex items-center space-x-2 px-6 py-3 bg-slate-900 text-white text-sm font-medium rounded-full shadow-sm hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.98]',
    resetBtn: 'text-sm text-slate-500 hover:text-slate-800 underline underline-offset-4 transition-colors',
    errorBox: 'mt-6 flex items-start space-x-3 text-red-600 bg-red-50 p-4 rounded-xl border border-red-100',
    approvalPanel: 'lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6 md:p-8 overflow-hidden transition-colors duration-300',
    approvalTitle: 'text-lg font-semibold tracking-tight text-slate-800',
    approvalIcon: 'w-5 h-5 text-emerald-600',
    diffPanel: 'lg:col-span-5 bg-slate-900 rounded-2xl shadow-sm border border-slate-800 p-6 flex flex-col transition-colors duration-300',
    diffTitle: 'text-sm font-semibold tracking-tight text-slate-200',
    diffInner: 'flex-1 bg-slate-950 rounded-xl border border-slate-800 p-4 overflow-hidden relative',
    diffPre: 'text-xs font-mono text-slate-300 overflow-auto h-full w-full absolute inset-4 right-4 bottom-4 pr-4 pb-4',
    dropzone: {
      label: 'text-slate-800',
      base: 'border-slate-300 hover:bg-slate-50 hover:border-slate-400 bg-white',
      active: 'border-blue-500 bg-blue-50',
      uploaded: 'border-emerald-300 bg-emerald-50/30',
      iconBase: 'p-3 bg-white border border-slate-100 rounded-full shadow-sm text-slate-400',
      textBase: 'text-slate-900',
      textSub: 'text-slate-500',
      iconReady: 'text-emerald-600 w-8 h-8 opacity-90',
      textReady: 'text-emerald-700 font-medium'
    },
    markdown: "prose-slate prose-headings:text-slate-900 prose-a:text-blue-600 prose-code:bg-slate-100 prose-code:text-emerald-700 prose-pre:bg-slate-900 prose-pre:border-slate-800"
  }
};
