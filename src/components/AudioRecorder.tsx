import { useState, useRef, useCallback, useEffect } from 'react';

interface AudioRecorderProps {
  onRecordingComplete: (blob: Blob) => void;
  disabled?: boolean;
}

export default function AudioRecorder({ onRecordingComplete, disabled }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [analyserData, setAnalyserData] = useState<number[]>(new Array(32).fill(0));

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [audioUrl]);

  const updateWaveform = useCallback(() => {
    if (!analyserRef.current) return;
    const data = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(data);
    // Take 32 evenly spaced samples
    const step = Math.floor(data.length / 32);
    const samples = Array.from({ length: 32 }, (_, i) => data[i * step] / 255);
    setAnalyserData(samples);
    animFrameRef.current = requestAnimationFrame(updateWaveform);
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setPermissionDenied(false);

      // Set up analyser
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        onRecordingComplete(blob);

        // Clean up
        stream.getTracks().forEach((t) => t.stop());
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        setAnalyserData(new Array(32).fill(0));
      };

      recorder.start();
      setIsRecording(true);
      setDuration(0);
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }

      // Start timer
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);

      // Start waveform
      updateWaveform();
    } catch {
      setPermissionDenied(true);
    }
  }, [onRecordingComplete, updateWaveform, audioUrl]);

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearRecording = useCallback(() => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setDuration(0);
  }, [audioUrl]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="audio-recorder" id="audio-recorder" role="region" aria-label="Audio recorder">
      {permissionDenied && (
        <div className="audio-error" id="audio-permission-error" role="alert">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <span>Microphone access denied. Please allow access in your browser settings.</span>
        </div>
      )}

      {/* Waveform Visualizer */}
      <div
        className="waveform-container"
        id="waveform-visualizer"
        role="img"
        aria-label={isRecording ? 'Audio waveform — recording in progress' : 'Audio waveform — idle'}
      >
        {analyserData.map((val, i) => (
          <div
            key={i}
            className="waveform-bar"
            style={{
              height: `${Math.max(4, val * 48)}px`,
              opacity: isRecording ? 0.4 + val * 0.6 : 0.15,
            }}
          />
        ))}
      </div>

      {/* Timer */}
      <div
        className={`audio-timer ${isRecording ? 'recording' : ''}`}
        id="audio-timer"
        aria-live="polite"
        aria-label={`Recording duration: ${formatTime(duration)}`}
      >
        {isRecording && <span className="rec-dot" aria-hidden="true" />}
        <span>{formatTime(duration)}</span>
      </div>

      {/* Controls */}
      <div className="audio-controls" id="audio-controls">
        {!isRecording ? (
          <>
            <button
              className="record-btn"
              id="start-record-btn"
              onClick={startRecording}
              disabled={disabled}
              aria-label="Start recording audio"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              <span>Record</span>
            </button>
            {audioUrl && (
              <button
                className="clear-btn"
                id="clear-recording-btn"
                onClick={clearRecording}
                aria-label="Clear recording"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </>
        ) : (
          <button
            className="stop-btn"
            id="stop-record-btn"
            onClick={stopRecording}
            aria-label="Stop recording audio"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="4" y="4" width="16" height="16" rx="2" />
            </svg>
            <span>Stop</span>
          </button>
        )}
      </div>

      {/* Playback */}
      {audioUrl && !isRecording && (
        <div className="audio-playback" id="audio-playback">
          <audio controls src={audioUrl} aria-label="Recorded audio playback" />
        </div>
      )}
    </div>
  );
}
