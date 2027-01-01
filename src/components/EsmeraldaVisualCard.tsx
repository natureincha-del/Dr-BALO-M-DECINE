import { ArrowDown, GitBranch, Info, Layers, Table2 } from 'lucide-react';
import { EsmeraldaVisual, EsmeraldaVisualNode } from '../types.ts';

const TONE_CLASSES: Record<
  NonNullable<EsmeraldaVisualNode['tone']>,
  { box: string; badge: string; title: string }
> = {
  primary: {
    box: 'bg-[#EBF3FC] border-[#93C5FD]',
    badge: 'bg-[#1557B0] text-white',
    title: 'text-[#0A2351]',
  },
  secondary: {
    box: 'bg-slate-50 border-slate-300',
    badge: 'bg-slate-600 text-white',
    title: 'text-slate-900',
  },
  warning: {
    box: 'bg-amber-50 border-amber-300',
    badge: 'bg-amber-600 text-white',
    title: 'text-amber-950',
  },
  danger: {
    box: 'bg-rose-50 border-rose-300',
    badge: 'bg-rose-600 text-white',
    title: 'text-rose-950',
  },
  success: {
    box: 'bg-emerald-50 border-emerald-300',
    badge: 'bg-emerald-700 text-white',
    title: 'text-emerald-950',
  },
};

function getVisualTypeMeta(type: EsmeraldaVisual['type']) {
  switch (type) {
    case 'comparison':
      return { label: 'Tableau comparatif', Icon: Table2 };
    case 'table':
      return { label: 'Tableau de synthèse', Icon: Table2 };
    case 'mechanism':
      return { label: 'Mécanisme physiopathologique', Icon: Layers };
    default:
      return { label: 'Algorithme / Arbre décisionnel', Icon: GitBranch };
  }
}

export function EsmeraldaVisualCard({ visual }: { visual: EsmeraldaVisual }) {
  const { label, Icon } = getVisualTypeMeta(visual.type);
  const isTabular =
    (visual.type === 'table' || visual.type === 'comparison') &&
    Array.isArray(visual.headers) &&
    visual.headers.length > 0 &&
    Array.isArray(visual.rows) &&
    visual.rows.length > 0;

  const nodes = Array.isArray(visual.nodes) ? visual.nodes : [];
  const edgeByFrom = new Map<string, string | undefined>();
  for (const edge of visual.edges || []) {
    if (!edgeByFrom.has(edge.from)) {
      edgeByFrom.set(edge.from, edge.label);
    }
  }

  const disclaimer =
    visual.disclaimer ||
    'Schéma pédagogique synthétique généré à des fins d’apprentissage — ne constitue pas une image médicale réelle de patient.';

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
      {/* Header */}
      <div className="bg-[#0A2351] px-3.5 py-2.5 text-white flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="w-4 h-4 text-emerald-200" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
            {label}
          </p>
          <h4 className="text-xs sm:text-sm font-extrabold leading-snug text-white">
            {visual.title}
          </h4>
        </div>
      </div>

      {/* Body */}
      {isTabular ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F5C4D] text-white">
                {visual.headers!.map((hdr, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 font-bold border-b border-emerald-800/30 whitespace-nowrap"
                  >
                    {hdr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visual.rows!.map((row, rIdx) => (
                <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/90' : 'bg-white'}>
                  {visual.headers!.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 border-b border-slate-100 align-top leading-relaxed ${
                        cIdx === 0 ? 'font-bold text-[#0A2351]' : 'text-slate-700'
                      }`}
                    >
                      {row[cIdx] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : nodes.length > 0 ? (
        <div className="p-3 sm:p-4 bg-white">
          <div className="flex flex-col items-stretch">
            {nodes.map((node, idx) => {
              const tone = TONE_CLASSES[node.tone || 'primary'] || TONE_CLASSES.primary;
              const isLast = idx === nodes.length - 1;
              const edgeLabel = edgeByFrom.get(node.id);
              return (
                <div key={node.id || idx} className="flex flex-col items-stretch">
                  <div className={`rounded-xl border px-3 py-2.5 flex items-start gap-2.5 ${tone.box}`}>
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${tone.badge}`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-xs sm:text-[13px] font-extrabold leading-snug ${tone.title}`}>
                        {node.label}
                      </p>
                      {node.detail && (
                        <p className="text-[11px] sm:text-xs text-slate-700 leading-relaxed mt-0.5">
                          {node.detail}
                        </p>
                      )}
                    </div>
                  </div>
                  {!isLast && (
                    <div className="flex items-center justify-center gap-2 py-1.5 text-[#0F5C4D]">
                      <ArrowDown className="w-4 h-4 shrink-0" />
                      {edgeLabel && (
                        <span className="text-[11px] font-semibold italic text-[#0F5C4D]">
                          {edgeLabel}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Caption & Disclaimer */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 space-y-1">
        {visual.caption && (
          <p className="text-[11px] font-medium text-slate-700 leading-snug">{visual.caption}</p>
        )}
        <p className="text-[10px] italic text-slate-500 flex items-start gap-1.5 leading-snug">
          <Info className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
          <span>{disclaimer}</span>
        </p>
      </div>
    </div>
  );
}
