// Reads a streamed response one line at a time.
export async function* readLines(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let left = '';
  for (;;) {
    const { done, value } = await reader.read();
    left += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = left.split(/\r?\n/);
    left = done ? '' : lines.pop();
    for (const line of lines) if (line) yield line;
    if (done) return;
  }
}
