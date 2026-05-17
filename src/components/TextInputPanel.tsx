import { useCallback } from 'react';

interface TextInputPanelProps {
  textInput: string;
  onTextInputChange: (value: string) => void;
  onSubmit: () => void;
  isStreaming: boolean;
}

export default function TextInputPanel({
  textInput,
  onTextInputChange,
  onSubmit,
  isStreaming,
}: TextInputPanelProps) {
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        onSubmit();
      }
    },
    [onSubmit]
  );

  return (
    <div className="text-input-area" id="text-input-area" role="tabpanel" aria-labelledby="text-mode-btn">
      <textarea
        id="prompt-textarea"
        className="prompt-input"
        placeholder="Enter your prompt here... (Shift+Enter for new line)"
        value={textInput}
        onChange={(e) => onTextInputChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={isStreaming}
        rows={5}
        aria-label="Text prompt input"
      />
      <div className="char-count" aria-live="off">
        {textInput.length > 0 && <span>{textInput.length} chars</span>}
      </div>
    </div>
  );
}
