// SHA-256 client-side verification helper for provably fair round seeds
export async function computeSha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyRoundCommitment(
  roundId: string,
  revealedSeed: string,
  resultNumber: number,
  expectedCommitment: string
): Promise<boolean> {
  const payload = `${roundId}:${revealedSeed}:${resultNumber}`;
  const computed = await computeSha256Hex(payload);
  return computed.toLowerCase() === expectedCommitment.toLowerCase();
}
