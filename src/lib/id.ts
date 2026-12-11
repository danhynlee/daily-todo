/** A random 12-character hex id. The first 7 characters are shown like a short git hash. */
export function newId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const shortId = (id: string) => id.slice(0, 7);
