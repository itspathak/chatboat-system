export interface TextChunk {
  index: number;
  content: string;
}

/** Splits text on paragraph/sentence boundaries with a small overlap for retrieval continuity. */
export function chunkText(text: string, maxChars = 900, overlap = 150): TextChunk[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const units: string[] = [];
  for (const paragraph of normalized.split(/\n+/)) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChars) {
      units.push(trimmed);
      continue;
    }
    const sentences = trimmed.match(/[^.!?。！？]+[.!?。！？]?/g) ?? [trimmed];
    let current = '';
    for (const sentence of sentences) {
      if (current.length + sentence.length > maxChars && current) {
        units.push(current.trim());
        current = sentence.length > maxChars ? sentence.slice(0, maxChars) : sentence;
      } else {
        current += sentence;
      }
    }
    if (current.trim()) units.push(current.trim());
  }

  const chunks: string[] = [];
  let buffer = '';
  for (const unit of units) {
    if (buffer.length + unit.length + 1 > maxChars && buffer) {
      chunks.push(buffer.trim());
      const tail = buffer.slice(-overlap).trim();
      buffer = tail ? `${tail}\n${unit}` : unit;
    } else {
      buffer = buffer ? `${buffer}\n${unit}` : unit;
    }
    if (buffer.length > maxChars) {
      chunks.push(buffer.slice(0, maxChars).trim());
      buffer = buffer.slice(maxChars - overlap).trim();
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());

  return chunks
    .filter((chunk) => chunk.length >= 20)
    .map((content, index) => ({ index, content }));
}
