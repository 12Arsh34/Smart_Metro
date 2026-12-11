import { useEffect, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { visionFrameUrl } from '../services/api';
import { metroAssets } from '../assets/metro';

export default function SurveillanceView({ coachId = 'C1', live = false, hasFrame = false, timestamp = null }) {
  const [tick, setTick] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!live || !hasFrame) return undefined;
    const timer = setInterval(() => setTick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [live, hasFrame]);
  const showFrame = hasFrame && !failed;
  return <div className="relative min-h-[230px] overflow-hidden rounded-2xl border border-slate-700 bg-[#071a35]">
    <img src={showFrame ? visionFrameUrl(coachId, tick) : metroAssets.coachInteriorReference} alt={showFrame ? `Last analyzed coach ${coachId} snapshot` : 'Reference image of a metro coach interior; not a live camera feed'} className="h-[280px] w-full object-cover" onError={() => setFailed(true)} onLoad={() => { if (hasFrame) setFailed(false); }} />
    <div className="absolute inset-0 bg-gradient-to-t from-[#071a35]/90 via-transparent to-black/25" />
    <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1.5 text-[9px] font-bold tracking-wider text-white">
      {showFrame ? <Camera className="h-3 w-3" /> : <CameraOff className="h-3 w-3" />}
      {showFrame ? live ? 'LAST ANALYZED FRAME · CURRENT' : 'LAST ANALYZED FRAME · STALE' : 'NO LIVE CAMERA FRAME'}
    </div>
    <div className="absolute inset-x-0 bottom-0 p-4 text-white">
      <div className="text-sm font-bold">{showFrame ? `Coach ${coachId} · latest image analysis` : 'Coach interior reference image'}</div>
      <div className="mt-1 text-[10px] text-slate-200">{showFrame ? `Analysis timestamp · ${timestamp || 'Unavailable'}` : 'Local project asset · illustrative only · no passenger data shown'}</div>
    </div>
  </div>;
}
