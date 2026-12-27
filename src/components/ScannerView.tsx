import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  ScanSearch,
  Search,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  channelLabel,
  formatFullDateTime,
  formatRelativeTime,
  riskLabel,
  riskSurfaceColor,
  riskTextColor,
} from '../lib/format';
import type { AlertRecord, RiskLevel, ScanChannel, ScanRecord } from '../types';

interface ScannerViewProps {
  scans: ScanRecord[];
  selectedScan: ScanRecord | null;
  onSelectScan: (scan: ScanRecord | null) => void;
  onScanCreated: (scan: ScanRecord, alert: AlertRecord | null) => void;
  onScanUpdated: (scan: ScanRecord) => void;
  onScanDeleted: (id: string) => void;
  onEscalateToSos: () => void;
}

const SAMPLE_MESSAGES: Array<{ label: string; channel: ScanChannel; sender: string; text: string }> = [
  {
    label: 'Fake Customs Call',
    channel: 'CALL_TRANSCRIPT',
    sender: '+91-1800-000-492',
    text: 'This is Mumbai Customs calling. A FedEx parcel linked to your Aadhaar card was seized with illegal drugs inside. We are connecting you to the CBI Crime Branch on Skype right now. Stay on video call and do not tell anyone in your family or an arrest warrant will be issued immediately.',
  },
  {
    label: 'Safe Account Threat',
    channel: 'WHATSAPP',
    sender: 'Crime Branch HQ',
    text: 'Final notice from Supreme Court monitoring cell: Your bank accounts are suspected of money laundering. Transfer Rs 1,80,000 immediately to the RBI safe verification account to avoid digital arrest. Amount will be refunded after audit.',
  },
  {
    label: 'Normal Delivery SMS',
    channel: 'SMS',
    sender: 'DM-BLUDRT',
    text: 'Your package #BD88412 is out for delivery today between 2 PM and 5 PM. Please share the delivery code only at your doorstep when receiving the parcel.',
  },
];

const CHANNELS: Array<{ value: ScanChannel; label: string }> = [
  { value: 'SMS', label: 'SMS' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'CALL_TRANSCRIPT', label: 'Call Transcript' },
  { value: 'EMAIL', label: 'Email' },
];

export function ScannerView({
  scans,
  selectedScan,
  onSelectScan,
  onScanCreated,
  onScanUpdated,
  onScanDeleted,
  onEscalateToSos,
}: ScannerViewProps) {
  const [channel, setChannel] = useState<ScanChannel>('WHATSAPP');
  const [sender, setSender] = useState('');
  const [content, setContent] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  // History filter
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Call recording permission flow (explicit user consent)
  const [showMicModal, setShowMicModal] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micMessage, setMicMessage] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  async function startAuthorizedRecording() {
    setShowMicModal(false);
    setMicMessage('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicMessage('Microphone capture is not supported in this browser. Paste a call transcript below instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      setChannel('CALL_TRANSCRIPT');
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
      setMicMessage('Recording call clip locally. Stop recording when finished, then enter key spoken phrases to run NLP analysis.');
    } catch {
      setMicMessage('Microphone permission denied. You can paste or type the suspicious call text below at any time.');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (content.trim().length < 12) {
      setError('Please enter at least 12 characters of the suspicious message or call transcript.');
      return;
    }
    setAnalyzing(true);
    try {
      const data = await apiRequest<{ scan: ScanRecord; alert: AlertRecord | null }>(
        '/api/scans/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            channel,
            sender: sender.trim(),
            content: content.trim(),
          }),
        },
      );
      onScanCreated(data.scan, data.alert);
      onSelectScan(data.scan);
      setContent('');
      setSender('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this communication.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function updateStatus(scan: ScanRecord, status: ScanRecord['status']) {
    try {
      const data = await apiRequest<{ scan: ScanRecord }>(`/api/scans/${scan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      onScanUpdated(data.scan);
      if (selectedScan?.id === scan.id) {
        onSelectScan(data.scan);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  async function removeScan(id: string) {
    try {
      await apiRequest(`/api/scans/${id}`, { method: 'DELETE' });
      onScanDeleted(id);
      if (selectedScan?.id === id) {
        onSelectScan(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    }
  }

  const filteredScans = scans.filter((scan) => {
    if (riskFilter !== 'ALL' && scan.riskLevel !== riskFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      scan.scamType.toLowerCase().includes(q) ||
      scan.summary.toLowerCase().includes(q) ||
      scan.sender.toLowerCase().includes(q) ||
      scan.content.toLowerCase().includes(q)
    );
  });

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:items-start">
        {/* Communication Input Module */}
        <section className="lg:col-span-7 widget-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
                Scam Detection Scanner
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                NLP-based risk assessment for digital arrest coercion, parcel threats, and phishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (recording ? stopRecording() : setShowMicModal(true))}
              className={`min-h-[42px] rounded-xl px-3.5 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                recording
                  ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                  : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {recording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop ({formatTimer(recordSeconds)})
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-[#0B3D91]" />
                  Record Call Note
                </>
              )}
            </button>
          </div>

          {micMessage && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-[#F6F8FA] px-4 py-3 text-xs text-slate-700 flex items-start justify-between gap-3">
              <span>{micMessage}</span>
              <button
                type="button"
                aria-label="Dismiss recording note"
                onClick={() => setMicMessage('')}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {audioUrl && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-[#F6F8FA] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-medium">Local audio clip (stays on your device)</span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(audioUrl);
                    setAudioUrl(null);
                  }}
                  className="text-[#B91C1C] hover:underline"
                >
                  Clear
                </button>
              </div>
              <audio controls src={audioUrl} className="w-full h-9" />
            </div>
          )}

          <form onSubmit={handleAnalyze} className="space-y-4">
            {/* Channel selector */}
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">Channel</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl bg-[#EEF2F6] p-1">
                {CHANNELS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setChannel(item.value)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      channel === item.value
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="scan-sender" className="block text-xs font-medium text-slate-600 mb-1.5">
                Sender / Caller ID <span className="font-normal text-slate-400">(optional, encrypted)</span>
              </label>
              <input
                id="scan-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                placeholder="e.g., +91-98XXX-XXXXX or Unknown WhatsApp Account"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="scan-content" className="text-xs font-medium text-slate-600">
                  Message or Call Transcript
                </label>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {content.length}/5000
                </span>
              </div>
              <textarea
                id="scan-content"
                rows={5}
                required
                maxLength={5000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste the suspicious SMS, WhatsApp forward, email, or spoken words from the caller..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:border-[#0B3D91] focus:outline-none focus:ring-2 focus:ring-[#0B3D91]/15"
              />
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                <span>Try a sample:</span>
                {SAMPLE_MESSAGES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setChannel(sample.channel);
                      setSender(sample.sender);
                      setContent(sample.text);
                      setError('');
                    }}
                    className="font-medium text-[#0B3D91] hover:underline whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={analyzing}
              className="w-full min-h-[48px] rounded-xl bg-[#0B3D91] px-5 text-sm font-semibold text-white hover:bg-[#082F70] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <ScanSearch className="h-4 w-4" />
              {analyzing ? 'Analyzing threat patterns...' : 'Run Risk Assessment'}
            </button>
          </form>
        </section>

        {/* Risk Explanation Inspector Panel */}
        <section className="lg:col-span-5 widget-card p-5 sm:p-6">
          {!selectedScan ? (
            <div className="py-12 text-center">
              <ScanSearch className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 font-display text-base font-semibold text-slate-900">
                Risk Assessment Report
              </h2>
              <p className="mt-1.5 text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Submit a communication or pick a past scan below to inspect its risk score, red-flag phrases, and recommended actions.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className={`font-semibold ${riskTextColor(selectedScan.riskLevel)}`}>
                      {riskLabel(selectedScan.riskLevel)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{channelLabel(selectedScan.channel)}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {selectedScan.scamType}
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {formatFullDateTime(selectedScan.createdAt)}
                  </p>
                </div>
                <div className={`shrink-0 rounded-xl border px-3 py-2 text-center ${riskSurfaceColor(selectedScan.riskLevel)}`}>
                  <p className="font-mono text-2xl font-bold tabular-nums leading-none">
                    {selectedScan.riskScore}
                  </p>
                  <p className="mt-1 text-[10px] font-medium">of 100</p>
                </div>
              </div>

              <div className="text-sm text-slate-700 leading-relaxed">
                {selectedScan.summary}
              </div>

              <div className="border-t border-slate-100 pt-4 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Urgency tactic</span>
                <span className="font-medium text-slate-900">{selectedScan.urgencyTactic}</span>
              </div>

              {selectedScan.indicators.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
                    Why this risk level was assigned
                  </h3>
                  <ul className="space-y-2.5">
                    {selectedScan.indicators.map((ind, idx) => (
                      <li key={idx} className="rounded-xl bg-[#F6F8FA] p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">"{ind.phrase}"</span>
                          <span className={`font-semibold shrink-0 ${riskTextColor(ind.severity)}`}>
                            {ind.category}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-600 leading-relaxed">{ind.explanation}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedScan.recommendedActions.length > 0 && (
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Recommended Steps</h3>
                  <ul className="space-y-1.5">
                    {selectedScan.recommendedActions.map((action, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                        <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#047857]" />
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-slate-100 pt-4 flex flex-wrap gap-2">
                {selectedScan.riskLevel === 'HIGH' && (
                  <button
                    type="button"
                    onClick={onEscalateToSos}
                    className="min-h-[42px] flex-1 rounded-xl bg-[#B91C1C] px-3 text-xs font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap"
                  >
                    Open Emergency SOS
                  </button>
                )}
                {selectedScan.status !== 'RESOLVED' ? (
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedScan, 'RESOLVED')}
                    className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Mark Reviewed
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateStatus(selectedScan, 'OPEN')}
                    className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Reopen Review
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete scan record"
                  onClick={() => removeScan(selectedScan.id)}
                  className="min-h-[42px] w-[42px] shrink-0 rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-[#FEF2F2] hover:text-[#B91C1C] hover:border-[#FECACA] flex items-center justify-center"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Encrypted Scan History */}
      <section className="widget-card overflow-hidden">
        <div className="border-b border-slate-100 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Encrypted Scan Vault
            </h2>
            <p className="text-xs text-slate-500">
              {scans.length} saved record{scans.length === 1 ? '' : 's'} protected with AES-256-GCM
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scans..."
                className="w-full sm:w-48 min-h-[40px] rounded-xl border border-slate-200 bg-[#F6F8FA] pl-9 pr-3 text-xs text-slate-900 focus:border-[#0B3D91] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#EEF2F6] p-1">
              {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setRiskFilter(lvl)}
                  className={`min-h-[32px] rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    riskFilter === lvl
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lvl === 'ALL' ? 'All' : lvl.charAt(0) + lvl.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredScans.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            {scans.length === 0
              ? 'No scans saved yet. Run your first analysis above.'
              : 'No scans match your current filter.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredScans.map((scan) => {
              const active = selectedScan?.id === scan.id;
              return (
                <li key={scan.id}>
                  <button
                    type="button"
                    onClick={() => onSelectScan(scan)}
                    className={`w-full px-5 py-4 text-left transition-colors flex items-center justify-between gap-4 ${
                      active ? 'bg-[#F6F9FE]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="mt-0.5 shrink-0">
                        {scan.riskLevel === 'HIGH' ? (
                          <ShieldAlert className="h-4 w-4 text-[#B91C1C]" />
                        ) : scan.riskLevel === 'MEDIUM' ? (
                          <AlertTriangle className="h-4 w-4 text-[#B45309]" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-[#047857]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span className={`font-semibold ${riskTextColor(scan.riskLevel)}`}>
                            {riskLabel(scan.riskLevel)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{channelLabel(scan.channel)}</span>
                          {scan.sender && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[140px]">{scan.sender}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatRelativeTime(scan.createdAt)}</span>
                        </div>
                        <p className="mt-0.5 font-display text-sm font-semibold text-slate-900 truncate">
                          {scan.scamType}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-mono text-base font-bold tabular-nums ${riskTextColor(scan.riskLevel)}`}>
                        {scan.riskScore}
                      </p>
                      <p className="text-[11px] text-slate-400">{scan.status.toLowerCase()}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Call Recording Permission Modal */}
      {showMicModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={() => setShowMicModal(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mic-permission-title"
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EBF1FA] text-[#0B3D91]">
              <Mic className="h-5 w-5" />
            </div>
            <h2 id="mic-permission-title" className="mt-4 font-display text-lg font-bold text-slate-900">
              Microphone Permission
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              ScamShield requests temporary microphone access only when you record a suspicious call note on speakerphone. Audio stays locally in your browser session and is never uploaded without your action.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowMicModal(false);
                  setMicMessage('Microphone access declined. Paste the text directly into the box instead.');
                }}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <MicOff className="h-4 w-4" />
                Decline
              </button>
              <button
                type="button"
                onClick={startAuthorizedRecording}
                className="min-h-[42px] rounded-xl bg-[#0B3D91] px-4 text-sm font-semibold text-white hover:bg-[#082F70]"
              >
                Allow & Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
