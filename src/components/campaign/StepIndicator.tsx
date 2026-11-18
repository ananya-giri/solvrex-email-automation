import { Check } from 'lucide-react';

interface StepIndicatorProps {
  currentStep: number;
  completedSteps: number[];
}

export default function StepIndicator({ currentStep, completedSteps }: StepIndicatorProps) {
  const steps = [
    { num: 1, label: 'Compose', desc: 'Identity & Message' },
    { num: 2, label: 'Upload', desc: 'Sheet & Documents' },
    { num: 3, label: 'Review & Match', desc: 'Columns & Verifications' },
    { num: 4, label: 'Approve & Send', desc: 'Compliance & Launch' },
  ];

  return (
    <nav aria-label="Campaign Creation Progress" className="w-full">
      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {steps.map((s) => {
          const isDone = completedSteps.includes(s.num);
          const isCurrent = currentStep === s.num;

          return (
            <li
              key={s.num}
              className={`relative flex items-center gap-3.5 p-4 rounded-2xl border transition-all duration-200 ${
                isCurrent
                  ? 'bg-gradient-to-tr from-[#f5f3ff] to-white border-[#7c3aed] shadow-xs ring-2 ring-[#7c3aed]/20'
                  : isDone
                  ? 'bg-white border-slate-200/80 text-slate-700 shadow-2xs'
                  : 'bg-white/70 border-slate-200/60 text-slate-400'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 transition-transform ${
                  isDone
                    ? 'bg-[#10b981] text-white shadow-sm shadow-emerald-500/20'
                    : isCurrent
                    ? 'bg-gradient-to-tr from-[#4f46e5] to-[#7c3aed] text-white shadow-md shadow-indigo-500/25'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isDone ? <Check className="w-5 h-5 stroke-[2.5]" /> : s.num}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-sm leading-tight truncate ${
                    isCurrent
                      ? 'text-[#4f46e5] font-extrabold'
                      : isDone
                      ? 'text-slate-900 font-bold'
                      : 'text-slate-500 font-semibold'
                  }`}
                >
                  {s.label}
                </p>
                <p className="text-xs text-slate-500 truncate mt-1 font-medium">
                  {s.desc}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
