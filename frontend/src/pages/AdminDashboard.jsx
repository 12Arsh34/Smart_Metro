import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  Cpu,
  History,
  Image as ImageIcon,
  Layers,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
  TrainFront,
} from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import CoachCard from '../components/coaches/CoachCard';
import RecommendedCoach from '../components/coaches/RecommendedCoach';
import StationProgress from '../components/metro/StationProgress';
import AdminAnalytics from '../components/admin/AdminAnalytics';
import VisionMonitor from '../components/admin/VisionMonitor';
import ImageGallery from '../components/admin/ImageGallery';
import SystemDiagnostics from '../components/admin/SystemDiagnostics';
import useDemoJourney from '../hooks/useDemoJourney';
import useVisionStatus from '../hooks/useVisionStatus';
import {
  advanceSimulation,
  clearEvaluation,
  previousStation,
  resetSimulation,
  selectStation,
  setDirection,
  submitGroundTruth,
} from '../services/api';
import { mapVisionStatus, sanitizeProviderText, selectActiveMetroData } from '../services/visionService';
import { getDensityConfig } from '../utils/densityUtils';

export default function AdminDashboard({
  user,
  systemState,
  visionState,
  health,
  isLoading,
  offline,
  error,
  statusMessage,
  refresh,
  runStationAction,
}) {
  const [activeSection, setActiveSection] = useState('overview');
  const [dataMode, setDataMode] = useState('auto'); // 'auto' | 'vision' | 'demo'
  const [gtCoach, setGtCoach] = useState('C1');
  const [gtCount, setGtCount] = useState('');
  const [gtMsg, setGtMsg] = useState('');

  const visionStatus = useVisionStatus(true);
  const station = systemState?.station;

  const activeData = useMemo(
    () => selectActiveMetroData({ systemState, visionState, dataMode }),
    [systemState, visionState, dataMode]
  );

  const journey = useDemoJourney({
    station,
    onNext: () => runStationAction(advanceSimulation, 'Demo journey advancing station'),
    onReset: () => runStationAction(resetSimulation, 'Resetting demo journey'),
    intervalMs: 5000,
  });

  const navItems = [
    { id: 'overview', label: 'Overview', icon: Activity },
    { id: 'stations', label: 'Station Management', icon: MapPin },
    { id: 'vision', label: 'Vision Monitor', icon: Cpu },
    { id: 'gallery', label: 'Image Gallery', icon: ImageIcon },
    { id: 'coaches', label: 'Coach Monitoring', icon: TrainFront },
    { id: 'analytics', label: 'Crowd Analytics', icon: ChartNoAxesCombined },
    { id: 'history', label: 'Detection History', icon: History },
    { id: 'alerts', label: 'Alerts & Incidents', icon: Bell, badge: activeData.alerts.length },
    { id: 'ground-truth', label: 'Ground Truth & Accuracy', icon: Target },
    { id: 'diagnostics', label: 'System Diagnostics', icon: ShieldAlert },
  ];

  const engineInfo = mapVisionStatus(visionStatus.engineStatus?.status || 'not_tested');
  const processedCount = visionStatus.frames.filter((f) => f.status === 'COMPLETED').length;
  const maxDensity = activeData.coaches.reduce((acc, c) => {
    const order = { LOW: 0, MODERATE: 1, HIGH: 2, CRITICAL: 3 };
    return (order[c.density_status] || 0) > (order[acc] || 0) ? c.density_status : acc;
  }, 'LOW');

  const handleGroundTruthSubmit = async (e) => {
    e.preventDefault();
    const num = Number(gtCount);
    if (!Number.isInteger(num) || num < 0) {
      setGtMsg('Enter a valid non-negative integer passenger count.');
      return;
    }
    try {
      await submitGroundTruth({ coach_id: gtCoach, actual_people: num });
      setGtCount('');
      setGtMsg(`Recorded ground truth for ${gtCoach}.`);
      visionStatus.refreshAll();
    } catch (err) {
      setGtMsg(sanitizeProviderText(err?.message || 'Could not record ground truth.'));
    }
  };

  return (
    <AdminLayout
      user={user}
      navItems={navItems}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      health={health}
      dataSourceBadge={activeData.dataSourceBadge}
    >
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span>{sanitizeProviderText(error)}</span>
          <button
            type="button"
            onClick={refresh}
            className="rounded-lg bg-rose-500/20 px-3 py-1 font-bold hover:bg-rose-500/30"
          >
            Retry
          </button>
        </div>
      )}

      {/* Data Mode & Quick Station Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0f172a] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-slate-400">Active Station:</span>
          <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 font-black text-sky-300">
            {station?.current} ({(station?.index ?? 0) + 1}/{station?.total ?? 12})
          </span>
          {journey.isRunning && (
            <span className="animate-pulse rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              DEMO JOURNEY RUNNING ({journey.intervalSeconds}s)
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Data Source:</span>
          {[
            ['auto', 'Auto (Vision Preferred)'],
            ['vision', 'Existing Vision Only'],
            ['demo', 'Prepared Sample Data'],
          ].map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDataMode(mode)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                dataMode === mode
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Current Station" value={station?.current || '—'} sub={`Prev: ${station?.previous || 'Origin'} · Next: ${station?.next || 'Terminal'}`} />
            <KpiCard label="Vision Engine Status" value={engineInfo.label} sub={engineInfo.description} />
            <KpiCard label="Image Assets" value={`${visionStatus.storedImages.length || 3} Available`} sub={`${processedCount} processed records`} />
            <KpiCard label="Network Crowd Level" value={maxDensity} sub={`${activeData.alerts.length} active alert(s)`} tone={getDensityConfig(maxDensity).textColor} />
          </div>

          <StationProgress
            station={station}
            theme="dark"
            onSelectStation={(name) => runStationAction(() => selectStation(name), `Selected ${name}`)}
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {activeData.coaches.map((coach) => (
              <CoachCard
                key={coach.id}
                coach={coach}
                theme="dark"
                showDetails
                recommended={Number(activeData.recommendation?.coach_id) === Number(coach.id)}
              />
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RecommendedCoach
                recommendation={activeData.recommendation}
                theme="dark"
                isSampleFallback={activeData.isSampleFallback}
              />
            </div>
            <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
                Active Alerts ({activeData.alerts.length})
              </div>
              {activeData.alerts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">No HIGH or CRITICAL alerts for {station?.current}.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {activeData.alerts.slice(0, 4).map((a) => (
                    <li
                      key={a.id}
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        a.type === 'critical'
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {a.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STATION MANAGEMENT */}
      {activeSection === 'stations' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
                  Shared Line 1 Monitoring Controls
                </div>
                <h2 className="mt-1 text-lg font-black text-white">Station Navigation & Demo Journey</h2>
                <p className="mt-1 text-xs text-slate-400">
                  Station changes update shared backend state and synchronize both Admin and User dashboards without calling external vision APIs.
                </p>
              </div>
              {statusMessage && (
                <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-sky-300">
                  {statusMessage}
                </span>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isLoading || !station?.previous}
                onClick={() => runStationAction(previousStation, 'Moved to previous station')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous Station
              </button>
              <button
                type="button"
                disabled={isLoading || station?.at_final_station}
                onClick={() => runStationAction(advanceSimulation, 'Advanced to next station')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 disabled:opacity-40"
              >
                Next Station
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() =>
                  runStationAction(
                    () =>
                      setDirection(
                        station?.direction === 'GHATKOPAR_TO_VERSOVA'
                          ? 'VERSOVA_TO_GHATKOPAR'
                          : 'GHATKOPAR_TO_VERSOVA'
                      ),
                    'Reversed route direction'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Reverse Direction
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => runStationAction(resetSimulation, 'Reset to origin station')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>

              <select
                value={station?.current || ''}
                onChange={(e) => runStationAction(() => selectStation(e.target.value), `Selected ${e.target.value}`)}
                className="ml-auto rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
              >
                {(station?.stations || []).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            {/* Demo Journey Controls */}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
              <span className="text-xs font-bold text-slate-300">Automated Demo Journey:</span>
              {journey.journeyState === 'idle' && (
                <button
                  type="button"
                  onClick={journey.start}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start Demo Journey
                </button>
              )}
              {journey.journeyState === 'running' && (
                <button
                  type="button"
                  onClick={journey.pause}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-amber-300"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause Demo Journey
                </button>
              )}
              {journey.journeyState === 'paused' && (
                <button
                  type="button"
                  onClick={journey.resume}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume Demo Journey
                </button>
              )}
              {journey.journeyState !== 'idle' && (
                <button
                  type="button"
                  onClick={journey.stop}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
                >
                  Stop
                </button>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-400">
                Interval (sec):
                <input
                  type="number"
                  min={2}
                  max={30}
                  value={journey.intervalSeconds}
                  onChange={(e) => journey.setIntervalSeconds(Number(e.target.value) || 5)}
                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                />
              </label>
            </div>
          </div>

          <StationProgress
            station={station}
            theme="dark"
            onSelectStation={(name) => runStationAction(() => selectStation(name), `Selected ${name}`)}
          />
        </div>
      )}

      {/* VISION MONITOR */}
      {activeSection === 'vision' && (
        <VisionMonitor
          station={station}
          stationImage={activeData.stationImage}
          coaches={activeData.coaches}
          engineStatus={visionStatus.engineStatus}
          cameraStatus={visionStatus.cameraStatus}
          storedImages={visionStatus.storedImages}
          frames={visionStatus.frames}
          onStatusUpdated={visionStatus.setEngineStatus}
          onRefreshAll={visionStatus.refreshAll}
        />
      )}

      {/* IMAGE GALLERY */}
      {activeSection === 'gallery' && (
        <ImageGallery
          storedImages={visionStatus.storedImages}
          frames={visionStatus.frames}
          onRefreshAll={visionStatus.refreshAll}
        />
      )}

      {/* COACH MONITORING */}
      {activeSection === 'coaches' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {activeData.coaches.map((coach) => (
              <CoachCard
                key={coach.id}
                coach={coach}
                theme="dark"
                showDetails
                recommended={Number(activeData.recommendation?.coach_id) === Number(coach.id)}
              />
            ))}
          </div>
          <RecommendedCoach
            recommendation={activeData.recommendation}
            theme="dark"
            isSampleFallback={activeData.isSampleFallback}
          />
        </div>
      )}

      {/* CROWD ANALYTICS */}
      {activeSection === 'analytics' && (
        <AdminAnalytics station={station} coaches={activeData.coaches} frames={visionStatus.frames} />
      )}

      {/* DETECTION HISTORY */}
      {activeSection === 'history' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
          <h2 className="text-lg font-black text-white">Detection & Ingestion History</h2>
          <p className="mt-1 text-xs text-slate-400">
            Persisted backend frame analysis records ({visionStatus.frames.length}).
          </p>
          {visionStatus.frames.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              No detection history records stored yet.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Frame ID</th>
                    <th className="py-2 pr-4">Filename</th>
                    <th className="py-2 pr-4">Coach</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Passengers</th>
                    <th className="py-2 pr-4">Duration</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-300">
                  {visionStatus.frames.map((f) => (
                    <tr key={f.frame_id}>
                      <td className="py-2.5 pr-4 font-mono text-[11px]">{f.frame_id}</td>
                      <td className="py-2.5 pr-4">{f.filename}</td>
                      <td className="py-2.5 pr-4">{f.coach_id}</td>
                      <td className="py-2.5 pr-4 font-bold">{f.status}</td>
                      <td className="py-2.5 pr-4">{f.analysis?.total_people ?? '—'}</td>
                      <td className="py-2.5 pr-4">{f.processing_ms != null ? `${f.processing_ms} ms` : '—'}</td>
                      <td className="py-2.5 text-slate-400">{new Date(f.received_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ALERTS & INCIDENTS */}
      {activeSection === 'alerts' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
          <h2 className="text-lg font-black text-white">Alerts & Incidents</h2>
          <p className="mt-1 text-xs text-slate-400">
            Active crowd advisories for {station?.current} ({activeData.dataSourceBadge}).
          </p>
          {activeData.alerts.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
              No HIGH or CRITICAL crowd alerts active at {station?.current}.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {activeData.alerts.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-4 text-xs ${
                    a.type === 'critical'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <div className="font-black uppercase tracking-wider">{a.type}</div>
                  <div className="mt-1 text-sm font-semibold">{a.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GROUND TRUTH & ACCURACY */}
      {activeSection === 'ground-truth' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <h2 className="text-lg font-black text-white">Ground Truth Evaluation</h2>
            {!visionStatus.evaluation || visionStatus.evaluation.sample_count === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-[#0b1324] p-6 text-center">
                <div className="text-sm font-black text-amber-300">GROUND TRUTH NOT AVAILABLE</div>
                <p className="mt-1 text-xs text-slate-400">
                  No verified ground-truth samples have been recorded yet. Accuracy metrics are only shown from real samples.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <KpiCard label="Samples" value={visionStatus.evaluation.sample_count} sub="Verified entries" />
                <KpiCard label="MAE (People)" value={visionStatus.evaluation.mae ?? '—'} sub="Mean absolute error" />
              </div>
            )}
            {visionStatus.evaluation?.sample_count > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await clearEvaluation();
                  visionStatus.refreshAll();
                }}
                className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20"
              >
                Clear Evaluation History
              </button>
            )}
          </div>

          <form onSubmit={handleGroundTruthSubmit} className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <h3 className="text-sm font-black text-white">Record Ground Truth Sample</h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <select
                value={gtCoach}
                onChange={(e) => setGtCoach(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {['C1', 'C2', 'C3', 'C4'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                value={gtCount}
                onChange={(e) => setGtCount(e.target.value)}
                placeholder="Actual passenger count"
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="mt-4 rounded-xl bg-sky-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-sky-400"
            >
              Submit Ground Truth
            </button>
            {gtMsg && <div className="mt-2 text-xs text-sky-300">{gtMsg}</div>}
          </form>
        </div>
      )}

      {/* SYSTEM DIAGNOSTICS */}
      {activeSection === 'diagnostics' && (
        <SystemDiagnostics
          health={health}
          engineStatus={visionStatus.engineStatus}
          frames={visionStatus.frames}
          offline={offline}
        />
      )}
    </AdminLayout>
  );
}

function KpiCard({ label, value, sub, tone = 'text-white' }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-4">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`mt-1.5 truncate text-lg font-black ${tone}`}>{value}</div>
      <div className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}
