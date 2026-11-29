export interface Span {
  start: number;
  end: number;
}
export interface Segment {
  text: string;
  marked: boolean;
}

/** Parte el mensaje en tramos; los fragmentos fuera del texto o vacíos se ignoran y los que se cruzan se unen. */
export const segments = (text: string, spans: readonly Span[]): Segment[] => {
  const valid = spans.filter((s) => s.start >= 0 && s.end > s.start && s.end <= text.length).sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  let i = 0;
  while (i < valid.length) {
    const first = valid[i] as Span;
    let end = first.end;
    for (i++; i < valid.length && (valid[i] as Span).start <= end; i++) end = Math.max(end, (valid[i] as Span).end);
    if (first.start > at) out.push({ text: text.slice(at, first.start), marked: false });
    out.push({ text: text.slice(first.start, end), marked: true });
    at = end;
  }
  if (at < text.length) out.push({ text: text.slice(at), marked: false });
  return out;
};
