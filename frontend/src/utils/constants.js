export const STATUS_MAP = {
  'To Do': { label: 'To Do', color: 'bg-slate-400' },
  'In Progress': { label: 'In Progress', color: 'bg-indigo-600' },
  'Done': { label: 'Done', color: 'bg-emerald-600' },
};

export const PRIORITY_MAP = {
  'HIGH': { label: 'HIGH', color: 'text-red-700 bg-red-50' },
  'MEDIUM': { label: 'MEDIUM', color: 'text-indigo-700 bg-indigo-50' },
  'LOW': { label: 'LOW', color: 'text-slate-600 bg-slate-100' },
};

export const PROJECT_STYLE_MAP = {
  'ACTIVE': { badge: 'text-indigo-700 bg-indigo-100', progress: 'bg-indigo-600', dateSub: 'text-slate-400' },
  'COMPLETED': { badge: 'text-emerald-700 bg-emerald-100', progress: 'bg-emerald-600', dateSub: 'text-slate-400' },
  'ON HOLD': { badge: 'text-amber-700 bg-amber-100', progress: 'bg-amber-600', dateSub: 'text-slate-400' },
  'ARCHIVED': { badge: 'text-slate-700 bg-slate-100', progress: 'bg-slate-500', dateSub: 'text-slate-400' },
};
