import type { ReactNode } from 'react';
import { BarChart3, Gauge, Layers, ShieldCheck, Sparkles, Workflow } from 'lucide-react';

const FEATURES = [
  { icon: Workflow, title: 'Plan and ship in one place', text: 'Projects, issues, kanban and sprints stay connected from idea to done.' },
  { icon: Gauge, title: 'See delivery health clearly', text: 'Live workload, progress and sprint metrics calculated from real records.' },
  { icon: ShieldCheck, title: 'Built for teams', text: 'Organization-scoped data with admin, project manager and developer roles.' },
];

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  eyebrow?: string;
}

export function AuthLayout({ title, subtitle, children, footer, eyebrow }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-40" aria-hidden="true" />
      <div className="relative mx-auto grid min-h-screen w-full max-w-[1500px] lg:grid-cols-[1.05fr_1fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] p-10 lg:flex xl:p-14">
          <div
            className="pointer-events-none absolute -left-24 top-24 h-96 w-96 rounded-full bg-electric/20 blur-[120px]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-violet/20 blur-[120px]"
            aria-hidden="true"
          />

          <div className="relative flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-electric-500 to-violet-500 shadow-glow">
              <Layers className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">DevTrack</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Engineering operating system</p>
            </div>
          </div>

          <div className="relative max-w-xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-electric/25 bg-electric/10 px-3 py-1 text-xs font-medium text-electric-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Built for modern engineering teams
            </div>
            <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight text-white xl:text-[46px]">
              Turn engineering work into{' '}
              <span className="text-gradient">predictable delivery.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-400">
              DevTrack brings projects, issues, sprints and team analytics together in a focused workspace —
              so your team spends less time chasing status and more time shipping.
            </p>

            <div className="mt-10 space-y-5">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                      <Icon className="h-[18px] w-[18px] text-electric-400" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-100">{feature.title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-400">{feature.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative flex items-center gap-6 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2">
              <BarChart3 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
              Live analytics from your data
            </span>
            <span className="h-1 w-1 rounded-full bg-slate-700" aria-hidden="true" />
            <span>FastAPI · React · TypeScript</span>
          </div>
        </section>

        <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-20">
          <div className="mx-auto w-full max-w-[430px]">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 shadow-glow">
                <Layers className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
              <div>
                <p className="text-base font-semibold tracking-tight text-white">DevTrack</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Engineering OS</p>
              </div>
            </div>

            {eyebrow && (
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-electric-400">{eyebrow}</p>
            )}
            <h2 className="text-[26px] font-semibold tracking-tight text-white sm:text-3xl">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{subtitle}</p>

            <div className="mt-7">{children}</div>

            <div className="mt-7 text-center text-sm text-slate-400">{footer}</div>
          </div>
        </section>
      </div>
    </div>
  );
}
