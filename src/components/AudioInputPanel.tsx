import AudioRecorder from './AudioRecorder';

interface AudioInputPanelProps {
  audioBlob: Blob | null;
  onAudioBlobChange: (blob: Blob) => void;
  isStreaming: boolean;
}

export default function AudioInputPanel({
  audioBlob,
  onAudioBlobChange,
  isStreaming,
}: AudioInputPanelProps) {
  return (
    <div className="audio-input-area" id="audio-input-area" role="tabpanel" aria-labelledby="audio-mode-btn">
      <AudioRecorder
        onRecordingComplete={(blob) => onAudioBlobChange(blob)}
        disabled={isStreaming}
      />
      {audioBlob && (
        <div className="audio-ready" role="status" aria-live="polite">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <span>Audio ready ({(audioBlob.size / 1024).toFixed(1)} KB)</span>
        </div>
      )}
    </div>
  );
}
