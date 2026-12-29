// Inline validation message shown under a calculator field.
//
// The wrapper is rendered for every guarded field, with or without a message, so
// the aria-live region already exists when the text appears and screen readers
// announce it. It never moves focus. The message colour comes from --error
// (contrast >= 6:1 on every surface in both themes, see app/globals.css) and the
// leading mark means colour is not the only cue.

interface Props {
  id: string;
  message: string | null;
}

export default function FieldError({ id, message }: Props) {
  return (
    <div id={id} aria-live="polite" style={message ? undefined : { marginTop: -6 }}>
      {message && (
        <span
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 6,
            fontFamily: "var(--font-mono)",
            fontSize: 12,
            fontWeight: 600,
            lineHeight: 1.45,
            color: "var(--error)",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              flexShrink: 0,
              width: 14,
              height: 14,
              marginTop: 1,
              border: "1.5px solid currentColor",
              borderRadius: "50%",
              fontSize: 10,
              lineHeight: "11px",
              textAlign: "center",
            }}
          >
            !
          </span>
          <span>{message}</span>
        </span>
      )}
    </div>
  );
}

/** Border colour for a guarded input: error wins over focus and default. */
export function guardBorder(error: string | null | undefined, focused: boolean): string {
  if (error) return "var(--error)";
  return focused ? "var(--accent)" : "var(--glass-border)";
}

/** aria-describedby value that lists the hint and, when present, the message. */
export function describedBy(hintId: string | undefined, errId: string | undefined): string | undefined {
  const ids = [hintId, errId].filter(Boolean).join(" ");
  return ids === "" ? undefined : ids;
}
