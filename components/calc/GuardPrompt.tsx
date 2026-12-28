// Shown where the result would appear while one or more inputs are invalid.
// Carries no product data. The live-region wrapper is always rendered so the
// message is announced when it appears; focus is never moved.

interface Props {
  message: string | null;
}

export default function GuardPrompt({ message }: Props) {
  return (
    <div aria-live="polite" data-testid="guard-prompt">
      {message && (
        <div
          className="vinci-card"
          style={{
            marginTop: 32,
            padding: "20px 28px",
            fontFamily: "var(--font-mono)",
            fontSize: 13,
            fontWeight: 600,
            lineHeight: 1.5,
            color: "var(--error)",
          }}
        >
          {message}
        </div>
      )}
    </div>
  );
}
