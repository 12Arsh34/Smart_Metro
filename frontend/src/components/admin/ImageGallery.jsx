import { useState } from 'react';
import { Image as ImageIcon, Maximize2, Play, RefreshCw, X } from 'lucide-react';
import {
  analyzeStoredDemoImage,
  frameThumbnailUrl,
  storedDemoAnnotatedUrl,
  storedDemoImageUrl,
} from '../../services/api';
import { STATION_IMAGE_MAPPING, STORED_IMAGE_CATALOG } from '../../data/stationImageMapping';
import { sanitizeProviderText } from '../../services/visionService';

export default function ImageGallery({ storedImages = [], frames = [], onRefreshAll }) {
  const [viewMode, setViewMode] = useState({}); // imageId -> 'original' | 'annotated'
  const [analyzingId, setAnalyzingId] = useState(null);
  const [results, setResults] = useState({});
  const [errors, setErrors] = useState({});
  const [brokenImages, setBrokenImages] = useState({});
  const [previewItem, setPreviewItem] = useState(null);

  const galleryItems =
    storedImages.length > 0
      ? storedImages
      : STORED_IMAGE_CATALOG.map((item) => ({
          image_id: item.imageId,
          filename: item.filename,
          coach_id: 'UNASSIGNED',
          width: item.width,
          height: item.height,
          size_bytes: item.sizeBytes,
          annotated_available: item.annotatedAvailable,
        }));

  const stationsForImage = (imageId) =>
    Object.values(STATION_IMAGE_MAPPING)
      .filter((m) => m.imageId === imageId)
      .map((m) => m.stationName);

  const handleAnalyze = async (imageId, force = false) => {
    setAnalyzingId(imageId);
    setErrors((prev) => ({ ...prev, [imageId]: '' }));
    try {
      const res = await analyzeStoredDemoImage(imageId, '', force);
      setResults((prev) => ({ ...prev, [imageId]: res }));
      onRefreshAll?.();
    } catch (err) {
      const msg = err?.isRateLimited
        ? `RATE LIMITED${err.retryAfterSeconds ? ` (retry after ${err.retryAfterSeconds}s)` : ''}. Manual retry required.`
        : sanitizeProviderText(err?.message || 'Image analysis failed');
      setErrors((prev) => ({ ...prev, [imageId]: msg }));
    } finally {
      setAnalyzingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">
              Backend Demonstration Image Store
            </div>
            <h2 className="mt-1 text-lg font-black text-white">
              Stored Demonstration Assets ({galleryItems.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Existing images are reused across the 12 Line 1 stations. Toggle Original/Annotated or click to inspect full size.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBrokenImages({});
              onRefreshAll?.();
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Gallery
          </button>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {galleryItems.map((img) => {
            const mode = viewMode[img.image_id] || 'original';
            const mappedStations = stationsForImage(img.image_id);
            const liveRes = results[img.image_id];
            const analysis = liveRes?.analysis || img.cached_analysis;
            const isCached = liveRes?.cached || (!!img.cached_analysis && !liveRes);
            const err = errors[img.image_id];
            const src =
              mode === 'annotated' && img.annotated_available
                ? storedDemoAnnotatedUrl(img.image_id)
                : storedDemoImageUrl(img.image_id);
            const imgKey = `${img.image_id}-${mode}`;
            const isBroken = !!brokenImages[imgKey];

            return (
              <article
                key={img.image_id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1324]"
              >
                <div className="relative flex h-60 items-center justify-center bg-[#070d1a] p-2">
                  {isBroken ? (
                    <div className="text-center text-xs text-slate-400">
                      <div>Unable to load image preview.</div>
                      <button
                        type="button"
                        onClick={() => setBrokenImages((p) => ({ ...p, [imgKey]: false }))}
                        className="mt-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-sky-300"
                      >
                        Reload Image
                      </button>
                    </div>
                  ) : (
                    <img
                      src={src}
                      alt={`${img.filename} (${mode})`}
                      onError={() => setBrokenImages((p) => ({ ...p, [imgKey]: true }))}
                      className="h-full w-full rounded-lg object-contain"
                    />
                  )}
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <span className="rounded-full bg-slate-950/85 px-2.5 py-1 text-[10px] font-bold text-sky-300 backdrop-blur">
                      {img.width}×{img.height}
                    </span>
                    <span className="rounded-full bg-slate-950/85 px-2.5 py-1 text-[10px] font-bold text-slate-300 backdrop-blur">
                      Reused Asset
                    </span>
                  </div>
                  <div className="absolute right-3 top-3 flex items-center gap-1.5">
                    {img.annotated_available && (
                      <div className="flex rounded-lg border border-slate-700 bg-slate-950/90 p-0.5 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setViewMode((p) => ({ ...p, [img.image_id]: 'original' }))}
                          className={`rounded px-2 py-0.5 ${mode === 'original' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'}`}
                        >
                          Original
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode((p) => ({ ...p, [img.image_id]: 'annotated' }))}
                          className={`rounded px-2 py-0.5 ${mode === 'annotated' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'}`}
                        >
                          Annotated
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      title="Inspect full size"
                      onClick={() => setPreviewItem({ ...img, mode, src })}
                      className="rounded-lg border border-slate-700 bg-slate-950/90 p-1.5 text-slate-300 hover:text-white"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-black text-white">{img.filename}</h3>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {img.coach_id || 'UNASSIGNED'}
                    </span>
                  </div>

                  <div className="mt-2 text-[11px] text-slate-400">
                    <strong className="text-slate-300">Mapped Stations:</strong>{' '}
                    {mappedStations.join(', ')}
                  </div>

                  {analysis ? (
                    <div className="mt-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs">
                      <div className="flex items-center justify-between font-bold text-emerald-300">
                        <span>{analysis.total_people} passengers detected</span>
                        <span>{analysis.density_status}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">
                        Occupancy: {analysis.occupancy_percentage}% ·{' '}
                        {isCached ? 'Cached analysis reused' : 'Fresh analysis'}
                      </div>
                      {img.cached_at && (
                        <div className="mt-1 text-[10px] text-slate-400">
                          Timestamp: {new Date(img.cached_at).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] text-slate-400">
                      No persisted vision analysis yet. Click Analyze Image to run on demand.
                    </div>
                  )}

                  {err && (
                    <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                      {err}
                    </div>
                  )}

                  <div className="mt-auto flex gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() => handleAnalyze(img.image_id, false)}
                      disabled={analyzingId === img.image_id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-black text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {analyzingId === img.image_id
                        ? 'Analyzing...'
                        : analysis
                        ? 'Use / Verify Cached'
                        : 'Analyze Image'}
                    </button>
                    {err && (
                      <button
                        type="button"
                        onClick={() => handleAnalyze(img.image_id, true)}
                        disabled={analyzingId === img.image_id}
                        className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Persisted Ingestion Frames */}
      <div className="rounded-2xl border border-slate-800 bg-[#0f172a] p-5">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-black text-white">
            Persisted Ingestion & Test Records ({frames.length})
          </h3>
        </div>
        {frames.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
            No persisted camera or manual test frames recorded yet.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {frames.map((f) => (
              <div key={f.frame_id} className="flex gap-3 rounded-xl border border-slate-800 bg-[#0b1324] p-3">
                <img
                  src={frameThumbnailUrl(f.frame_id)}
                  alt={f.filename}
                  className="h-16 w-20 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-bold text-white">{f.filename}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      f.status === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : f.status === 'FAILED'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {f.status}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    Coach: {f.coach_id} · {f.analysis ? `${f.analysis.total_people} people` : sanitizeProviderText(f.error || 'Pending')}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">
                    {new Date(f.received_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full-size Preview Lightbox */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1324] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
              <div>
                <div className="text-sm font-black text-white">{previewItem.filename}</div>
                <div className="text-xs text-slate-400">
                  {previewItem.mode === 'annotated' ? 'Annotated View' : 'Original View'} · {previewItem.width}×{previewItem.height}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-[#070d1a] p-4">
              <img
                src={previewItem.src}
                alt={previewItem.filename}
                className="max-h-[68vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
