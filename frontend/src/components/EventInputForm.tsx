import type { FormEvent } from 'react';
import { Calendar, DollarSign, Loader2, Play, Sparkles, Square, Users, Zap } from 'lucide-react';
import type { DemoPreset, EventRequest } from '../types';

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'college-tech-workshop',
    label: 'College Tech Workshop',
    badge: "Triggers Devil's Advocate Critique & Revision",
    description: '100 guests · $15,000 tight budget ($150/guest) · 2026-12-20',
    highlightRevision: true,
    request: {
      event_type: 'College Tech Workshop',
      date: '2026-12-20',
      budget: 15000,
      guests: 100,
    },
  },
  {
    id: 'startup-launch-mixer',
    label: 'Startup Product Launch Mixer',
    badge: 'Balanced Budget Preset',
    description: '60 guests · $25,000 budget (~$417/guest) · 2026-12-28',
    highlightRevision: false,
    request: {
      event_type: 'Startup Product Launch Mixer',
      date: '2026-12-28',
      budget: 25000,
      guests: 60,
    },
  },
];

interface EventInputFormProps {
  form: EventRequest;
  isStreaming: boolean;
  onChange: (next: EventRequest) => void;
  onSubmit: (request: EventRequest) => void;
  onCancel: () => void;
}

export function EventInputForm({
  form,
  isStreaming,
  onChange,
  onSubmit,
  onCancel,
}: EventInputFormProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isStreaming) return;
    if (!form.event_type.trim() || !form.date || form.budget <= 0 || form.guests <= 0) return;
    onSubmit({
      ...form,
      event_type: form.event_type.trim(),
    });
  };

  const handlePresetClick = (preset: DemoPreset) => {
    onChange(preset.request);
    if (!isStreaming) {
      onSubmit(preset.request);
    }
  };

  const perGuest = form.guests > 0 && form.budget > 0 ? form.budget / form.guests : 0;

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/65 p-5 shadow-xl shadow-black/30 backdrop-blur-md sm:p-6">
      <div className="mb-5 flex flex-col justify-between gap-3 border-b border-zinc-800/80 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-100">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Event Parameters
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Configure your event brief or launch a one-click demo scenario below.
          </p>
        </div>
        {perGuest > 0 && (
          <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-zinc-700/80 bg-zinc-950/70 px-3 py-1 text-xs text-zinc-300 sm:self-auto">
            <span className="text-zinc-500">Per-guest cap:</span>
            <span className="font-mono font-medium text-indigo-300">
              ${perGuest.toFixed(2)}
            </span>
          </div>
        )}
      </div>

      {/* One-Click Demo Presets */}
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          <Zap className="h-3.5 w-3.5 text-amber-400" />
          One-Click Demo Presets
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {DEMO_PRESETS.map((preset) => {
            const isSelected =
              form.event_type === preset.request.event_type &&
              form.budget === preset.request.budget &&
              form.guests === preset.request.guests &&
              form.date === preset.request.date;

            return (
              <button
                key={preset.id}
                type="button"
                disabled={isStreaming}
                onClick={() => handlePresetClick(preset)}
                className={`group relative flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-55 ${
                  isSelected
                    ? 'border-indigo-500/60 bg-indigo-500/10 shadow-sm shadow-indigo-500/10'
                    : 'border-zinc-800 bg-zinc-950/55 hover:border-zinc-700 hover:bg-zinc-900/90'
                }`}
              >
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-100 group-hover:text-white">
                    {preset.label}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                      preset.highlightRevision
                        ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>
                <span className="text-xs text-zinc-400">{preset.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label htmlFor="event_type" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Event Type
          </label>
          <input
            id="event_type"
            type="text"
            required
            placeholder="e.g., AI Developer Summit"
            value={form.event_type}
            disabled={isStreaming}
            onChange={(e) => onChange({ ...form, event_type: e.target.value })}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="event_date" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Date
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="event_date"
              type="date"
              required
              value={form.date}
              disabled={isStreaming}
              onChange={(e) => onChange({ ...form, date: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 py-2.5 pr-3 pl-9 text-sm text-zinc-100 transition focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="event_budget" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Budget (USD)
          </label>
          <div className="relative">
            <DollarSign className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="event_budget"
              type="number"
              min={100}
              step={50}
              required
              value={form.budget}
              disabled={isStreaming}
              onChange={(e) => onChange({ ...form, budget: Number(e.target.value) })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 py-2.5 pr-3 pl-8 font-mono text-sm text-zinc-100 transition focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="event_guests" className="mb-1.5 block text-xs font-medium text-zinc-300">
            Guests
          </label>
          <div className="relative">
            <Users className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              id="event_guests"
              type="number"
              min={1}
              step={1}
              required
              value={form.guests}
              disabled={isStreaming}
              onChange={(e) => onChange({ ...form, guests: Number(e.target.value) })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 py-2.5 pr-3 pl-9 font-mono text-sm text-zinc-100 transition focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1 sm:col-span-2 lg:col-span-12">
          {isStreaming ? (
            <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
              <div className="flex items-center gap-2 text-xs text-indigo-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Trio orchestrating in real time...</span>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            </div>
          ) : (
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:bg-indigo-400 focus:ring-2 focus:ring-indigo-400/50 focus:outline-none sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              Plan Event
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
