import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { SCAM_SCENARIOS, type ScamScenario } from '../data/scenarios';
import { apiRequest } from '../lib/api';
import type { UserProfile } from '../types';

interface SimulatorViewProps {
  user: UserProfile;
  onScenarioCompleted: (updatedUser: UserProfile, scenarioTitle: string) => void;
}

const SIMULATOR_BANNER_URL = '/src/assets/images/scamshield_simulator_banner_1798352188749.jpg';

export function SimulatorView({ user, onScenarioCompleted }: SimulatorViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [active, setActive] = useState<ScamScenario | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [finished, setFinished] = useState(false);

  function startScenario(scenario: ScamScenario) {
    setActive(scenario);
    setStepIdx(0);
    setPickedOptionId(null);
    setFinished(false);
  }

  async function handleNext() {
    if (!active) return;
    if (stepIdx < active.steps.length - 1) {
      setStepIdx((i) => i + 1);
      setPickedOptionId(null);
      return;
    }

    setCompleting(true);
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/simulator/complete', {
        method: 'POST',
        body: JSON.stringify({ scenarioId: active.id }),
      });
      setFinished(true);
      onScenarioCompleted(data.user, active.title);
    } finally {
      setCompleting(false);
    }
  }

  if (active) {
    const step = active.steps[stepIdx];
    const picked = step.options.find((o) => o.id === pickedOptionId) ?? null;

    return (
      <div className="space-y-5 max-w-3xl">
        <button
          type="button"
          onClick={() => setActive(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to all scenarios
        </button>

        <section className="widget-card p-6 sm:p-7">
          {!finished ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  {active.tactic} · Stage {stepIdx + 1} of {active.steps.length}
                </span>
                <span className="font-mono tabular-nums">{active.duration}</span>
              </div>
              <h1 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-slate-900">
                {active.title}
              </h1>

              <p className="mt-4 text-sm text-slate-700 leading-relaxed">{step.prompt}</p>

              <blockquote className="mt-4 rounded-xl bg-[#F6F8FA] border border-slate-200 p-4 text-sm italic text-slate-800 leading-relaxed">
                {step.callerLine}
              </blockquote>

              <div className="mt-5 space-y-2.5">
                {step.options.map((opt) => {
                  const selected = pickedOptionId === opt.id;
                  const stateClasses = !selected
                    ? 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                    : opt.safe
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]';

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPickedOptionId(opt.id)}
                      className={`w-full min-h-[52px] rounded-xl border p-4 text-left text-sm font-medium transition-colors flex items-start justify-between gap-3 ${stateClasses}`}
                    >
                      <span>{opt.label}</span>
                      {selected && (
                        opt.safe ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#047857]" />
                        ) : (
                          <ShieldAlert className="h-5 w-5 shrink-0 text-[#B91C1C]" />
                        )
                      )}
                    </button>
                  );
                })}
              </div>

              {picked && (
                <div className="mt-5 rounded-xl bg-[#F6F8FA] border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed">
                  <p className={`font-semibold ${picked.safe ? 'text-[#047857]' : 'text-[#B91C1C]'}`}>
                    {picked.safe ? 'Safe response' : 'Caution: high-risk choice'}
                  </p>
                  <p className="mt-1">{picked.feedback}</p>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  disabled={!pickedOptionId || completing}
                  onClick={handleNext}
                  className="min-h-[46px] rounded-xl bg-[#0B3D91] px-6 text-sm font-semibold text-white hover:bg-[#082F70] disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {stepIdx < active.steps.length - 1
                    ? 'Next Stage'
                    : completing
                      ? 'Saving progress...'
                      : 'Complete Drill'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-6">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#047857]" />
              <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">
                Drill Completed
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                You completed <strong>{active.title}</strong>. Key warning signs to remember next time:
              </p>
              <ul className="mt-5 max-w-md mx-auto space-y-2 text-left">
                {active.redFlags.map((flag, i) => (
                  <li key={i} className="rounded-xl bg-[#F6F8FA] px-4 py-2.5 text-xs text-slate-800">
                    {flag}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setActive(null)}
                className="mt-6 min-h-[46px] rounded-xl bg-[#0B3D91] px-6 text-sm font-semibold text-white hover:bg-[#082F70]"
              >
                Return to Simulator
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 text-white">
        {!imgFailed && (
          <img
            src={SIMULATOR_BANNER_URL}
            alt="Quiet desk with smartphone and navy notebook"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/35" />
        <div className="relative z-10 p-6 sm:p-8 max-w-2xl">
          <p className="text-xs text-slate-300 font-mono">
            {user.completedScenarios.length} of {SCAM_SCENARIOS.length} drills completed
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
            Digital Arrest Attack Simulator
          </h1>
          <p className="mt-2 text-sm text-slate-200 leading-relaxed">
            Practice recognizing real-world impersonation scripts safely before a scammer calls you or an elderly family member.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SCAM_SCENARIOS.map((scenario) => {
          const done = user.completedScenarios.includes(scenario.id);
          return (
            <article
              key={scenario.id}
              className="widget-card p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {scenario.tactic} · {scenario.duration}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                  {scenario.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{scenario.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => startScenario(scenario)}
                className={`w-full min-h-[44px] rounded-xl px-4 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
                  done
                    ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    : 'bg-[#0B3D91] text-white hover:bg-[#082F70]'
                }`}
              >
                {done ? 'Practice Again' : 'Start Simulation'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
