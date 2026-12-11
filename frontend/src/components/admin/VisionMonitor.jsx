import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import {
  startCamera,
  stopCamera,
  testAnalysisService,
  uploadVideoSource,
  uploadVisionTest,
  visionFrameUrl,
} from '../../services/api';
import { mapVisionStatus, sanitizeProviderText } from '../../services/visionService';

export default function VisionMonitor({
  station,
  stationImage,
  coaches,
  engineStatus,
  cameraStatus,
  storedImages,
  frames,
  onStatusUpdated,
  onRefreshAll,
}) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [selectedCoach, setSelectedCoach] = useState('C1');
  const [showAnnotated, setShowAnnotated] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [camSource, setCamSource] = useState('0');
  const [camCoach, setCamCoach] = useState('C1');
  const [camInterval, setCamInterval] = useState(5);
  const [camBusy, setCamBusy] = useState(false);
  const [camMsg, setCamMsg] = useState('');

  const statusInfo = mapVisionStatus(testResult?.status || engineStatus?.status || 'not_tested');
  const latestFrame = frames?.[0] || null;
  const activeCoach = coaches.find((c) => `C${c.id}` === selectedCoach || c.coach_id === selectedCoach);
  const hasLiveFrame = activeCoach?.source === 'vision' && activeCoach?.vision?.has_frame;

  const previewUrl = hasLiveFrame
    ? visionFrameUrl(selectedCoach, Math.floor(Date.now() / 5000))
    : showAnnotated && stationImage?.annotatedUrl
    ? stationImage.annotatedUrl
    : stationImage?.originalUrl;

  const handleTestService = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAnalysisService();
      setTestResult(res);
      onStatusUpdated?.((prev) => ({ ...(prev || {}), ...res }));
      onRefreshAll?.();
    } catch (err) {
      const errData = err?.data || {};
      setTestResult({
        status: errData.status || (err?.isRateLimited ? 'rate_limited' : 'api_error'),
        response_time_ms: errData.response_time_ms ?? null,
        checked_at: errData.checked_at || new Date().toISOString(),
        error: sanitizeProviderText(errData.error || err?.message || 'Service test failed'),
      });
      onRefreshAll?.();
    } finally {
      setTesting(false);
    }
  };

  const handleUploadTest = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setUploadResult(null);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('coach_id', selectedCoach);
      const res = await uploadVisionTest(fd);
      setUploadResult(res);
      onRefreshAll?.();
    } catch (err) {
      setUploadError(sanitizeProviderText(err?.message || 'Image analysis failed'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCamBusy(true);
    setCamMsg('');
    try {
      const fd = new FormData();
      fd.append('video', file);
      const res = await uploadVideoSource(fd);
      setCamSource(res.source_id);
      setCamMsg(`Uploaded video ready: ${res.filename}`);
    } catch (err) {
      setCamMsg(sanitizeProviderText(err?.message || 'Video upload failed'));
    } finally {
      setCamBusy(false);
      e.target.value = '';
    }
  };

  const handleStartCamera = async () => {
    setCamBusy(true);
    setCamMsg('');
    try {
      const res = await startCamera({ source: camSource, coach_id: camCoach, interval: Number(camInterval) || 5 });
      setCamMsg(res.message || 'Camera sampler started');
      onRefreshAll?.();
    } catch (err) {
      setCamMsg(sanitizeProviderText(err?.message || 'Could not start camera sampler'));
    } finally {
      setCamBusy(false);
    }
  };

  const handleStopCamera = async () => {
    setCamBusy(true);
    setCamMsg('');
    try {
      await stopCamera();
      setCamMsg('Camera sampler stopped');
      onRefreshAll?.();
    } catch (err) {
      setCamMsg(sanitizeProviderText(err?.message || 'Could not stop camera sampler'));
    } finally {
      setCamBusy(false);
    }
  };

  const toneBadge = {
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    slate: 'bg-slate-800 text-slate-300 border-slate-700',
  }[statusInfo.tone];

  return (
    <div className="space-y-6">
      {/* Top Status & Connection Test */}
      <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Computer Vision Engine
            </div>
            <h2 className="mt-1 text-lg font-black text-white">Vision Monitoring & Service Health</h2>
            <p className="mt-1 text-xs text-slate-400">
              Explicit admin-triggered service test. Cached results are reused across stations to prevent rate limits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black ${toneBadge}`}>
              {statusInfo.tone === 'emerald' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {statusInfo.code}
            </span>
            <button
              type="button"
              onClick={handleTestService}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-black text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
              {testing ? 'TESTING...' : 'TEST VISION SERVICE'}
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricBox
            label="Analysis Service"
            value={statusInfo.label}
            sub={statusInfo.description}
          />
          <MetricBox
            label="Last Analysis Time"
            value={latestFrame?.received_at ? new Date(latestFrame.received_at).toLocaleString() : 'No live capture yet'}
            sub={latestFrame ? `Frame ${latestFrame.frame_id}` : 'Using cached/prepared assets'}
          />
          <MetricBox
            label="Last Response Time"
            value={
              (testResult?.response_time_ms ?? engineStatus?.last_response_ms) != null
                ? `${testResult?.response_time_ms ?? engineStatus?.last_response_ms} ms`
                : 'Not measured'
            }
            sub={engineStatus?.updated_at ? `Updated ${new Date(engineStatus.updated_at).toLocaleTimeString()}` : 'Run service test'}
          />
          <MetricBox
            label="Stored Image Assets"
            value={`${storedImages?.length || 3} Base Images`}
            sub={`${frames?.length || 0} persisted ingestion records`}
          />
        </div>
      </div>

      {/* Station & Coach Image Inspection */}
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5 xl:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
                Station Visual Asset · {station?.current}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {hasLiveFrame
                  ? `Latest live snapshot for ${selectedCoach}`
                  : `${stationImage?.filename} (${stationImage?.reuseNote || 'Stored demonstration asset'})`}
              </div>
            </div>
            {!hasLiveFrame && stationImage?.annotatedUrl && (
              <div className="flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setShowAnnotated(false)}
                  className={`rounded-md px-2.5 py-1 ${!showAnnotated ? 'bg-sky-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Original
                </button>
                <button
                  type="button"
                  onClick={() => setShowAnnotated(true)}
                  className={`rounded-md px-2.5 py-1 ${showAnnotated ? 'bg-sky-500 text-slate-950' : 'text-slate-400'}`}
                >
                  Annotated
                </button>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#070d1a]">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={`Coach view for ${station?.current || 'station'}`}
                className="max-h-[380px] w-full object-contain"
              />
            ) : (
              <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                No image asset available
              </div>
            )}
          </div>
        </div>

        {/* Coach Detection Details & Manual Upload Test */}
        <div className="space-y-4 xl:col-span-2">
          <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Coach-Specific Analysis
            </div>
            <div className="mt-3 flex gap-2">
              {['C1', 'C2', 'C3', 'C4'].map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setSelectedCoach(cid)}
                  className={`flex-1 rounded-lg border py-2 text-xs font-bold ${
                    selectedCoach === cid
                      ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  {cid}
                </button>
              ))}
            </div>
            {activeCoach ? (
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Passenger Estimate</span>
                  <strong className="text-white">
                    {activeCoach.current_load} / {activeCoach.capacity}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Occupancy</span>
                  <strong className="text-sky-300">{activeCoach.occupancy_percentage}%</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Density Classification</span>
                  <strong className="text-white">{activeCoach.density_status}</strong>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Seated / Standing</span>
                  <strong className="text-slate-400">
                    {activeCoach.vision?.seated_people != null
                      ? `${activeCoach.vision.seated_people} / ${activeCoach.vision.standing_people}`
                      : 'Unavailable'}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="mt-4 text-xs text-slate-500">No telemetry for {selectedCoach}.</div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Manual Image Analysis Test
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Upload one image to run an isolated analysis for {selectedCoach}.
            </p>
            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/80 px-4 py-3 text-xs font-bold text-sky-300 hover:border-sky-400">
              <Upload className="h-4 w-4" />
              {uploading ? 'Analyzing Image...' : 'Upload Image for Analysis'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUploadTest} disabled={uploading} />
            </label>
            {uploadError && <div className="mt-2 text-xs text-rose-300">{uploadError}</div>}
            {uploadResult?.analysis && (
              <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <div>
                  Result: <strong>{uploadResult.analysis.total_people} passengers</strong> ({uploadResult.analysis.occupancy_percentage}% · {uploadResult.analysis.density_status})
                </div>
                {uploadResult.cached && <div className="mt-1 text-[11px] text-sky-300">Reused cached analysis (0 API calls)</div>}
              </div>
            )}
          </div>

          {/* Camera / Video Sampler Controls */}
          <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
                Edge Sampler Process
              </div>
              <span className={`text-[10px] font-bold ${cameraStatus?.camera?.status === 'running' ? 'text-emerald-300' : 'text-slate-400'}`}>
                {cameraStatus?.camera?.status === 'running' ? 'RUNNING' : 'STOPPED'}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <input
                value={camSource}
                onChange={(e) => setCamSource(e.target.value)}
                placeholder="0 or RTSP URL"
                className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <select
                value={camCoach}
                onChange={(e) => setCamCoach(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                {['C1', 'C2', 'C3', 'C4'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1 text-[11px] text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Interval (s):
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={camInterval}
                  onChange={(e) => setCamInterval(e.target.value)}
                  className="w-14 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs text-white"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-slate-800">
                <Video className="h-3.5 w-3.5" />
                Video
                <input type="file" accept=".mp4,.mov,.avi,.mkv,.webm" className="hidden" onChange={handleVideoUpload} />
              </label>
              {cameraStatus?.camera?.status === 'running' ? (
                <button
                  type="button"
                  onClick={handleStopCamera}
                  disabled={camBusy}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartCamera}
                  disabled={camBusy}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-3 w-3" />
                  Start
                </button>
              )}
            </div>
            {camMsg && <div className="mt-2 text-[11px] text-sky-300">{camMsg}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricBox({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-3.5">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 truncate text-sm font-black text-white">{value}</div>
      <div className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}
