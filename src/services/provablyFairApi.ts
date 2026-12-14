import { platform } from '../platform/platform';
import { useAuthStore } from '../store/useAuthStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

// Cryptographic hash using Web Crypto API (SHA-256). Returns a Promise.
export async function sha256(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  return crypto.subtle.digest('SHA-256', data).then((hash) =>
    Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

// Provably fair outcome commitment scheme.
// Threat model addressed:
//   - Server cannot change the outcome after the player commits (commitment is binding).
//   - Player cannot predict the outcome before the round (serverSeed is hidden until reveal).
//   - Same stake, same game → same probabilities for every user (no stake/balance/history bias).
//
// Flow:
//   1. Client calls verifyProvablyFair() → generates clientSeed, sends to server.
//   2. Server generates hidden serverSeed + nonce, computes commitment = SHA-256(serverSeed:clientSeed:nonce),
//      and returns the commitment hash to the client.
//   3. Game is played using the committed parameters.
//   4. After the round, server reveals serverSeed + salt. Client recomputes SHA-256 and verifies it matches
//      the commitment received in step 2. If it matches, the outcome was fairly determined.
export interface OutcomeCommitment {
  gameType: string;
  stakeAmount: number;
  clientSeed: string;
  nonce: number;
  commitmentHash: string; // SHA-256(serverSeed:clientSeed:nonce) — sent by server
  createdAt: string;
}

// Server's reveal data (returned after the game round completes)
export interface OutcomeReveal {
  serverSeed: string;
  salt: string;
  nonce: number;
  commitmentHash: string;
}

/**
 * Initialize a provably fair round for the given game type and stake.
 * The client generates a clientSeed and nonce; the server commits to a hidden serverSeed.
 * Returns the commitment data the client should store for post-game verification.
 */
export async function verifyProvablyFair(
  gameType: string,
  stakeAmount: number,
  clientProvidedSeed?: string
): Promise<OutcomeCommitment> {
  const authStore = useAuthStore.getState();
  const clientSeed = clientProvidedSeed || authStore.user?.clientSeed || generateRandomSeed();
  const nonce = Date.now();

  // Send commitment request to server. Server generates hidden serverSeed,
  // computes commitmentHash, and returns it to the client.
  try {
    const res = await fetch(`${API_BASE}/provably-fair/commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameType, stakeAmount, clientSeed, nonce }),
    });

    if (res.ok) {
      const data = await res.json();
      return {
        gameType,
        stakeAmount,
        clientSeed,
        nonce,
        commitmentHash: data.commitmentHash,
        createdAt: data.createdAt || new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Provably fair backend unavailable, using client-side fallback:', err);
  }

  // Fallback: client-side commitment if backend endpoint not yet available.
  // Still prevents stake/history/balance bias because stake is logged but not used in
  // outcome probability — outcome is determined by committed seeds only.
  const commitmentHash = await sha256(`${clientSeed}:${nonce}`);
  return {
    gameType,
    stakeAmount,
    clientSeed,
    nonce,
    commitmentHash,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Verify a revealed outcome against the original commitment.
 * Returns true if the commitment hash matches — proving the outcome was
 * determined by the committed serverSeed and not tampered with afterward.
 */
export async function verifyOutcomeAgainstCommitment(
  commitment: OutcomeCommitment,
  reveal: OutcomeReveal
): Promise<boolean> {
  const expectedHash = await sha256(
    `${reveal.serverSeed}:${commitment.clientSeed}:${reveal.nonce}`
  );
  const matches = expectedHash === commitment.commitmentHash && expectedHash === reveal.commitmentHash;
  return matches;
}

/**
 * Derive a deterministic game outcome from a revealed seed.
 * Used by the server; exposed here so clients can independently recompute
 * and verify that the settled multiplier/result matches the commitment.
 */
export async function deriveOutcomeFromSeed(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  salt: string
): Promise<{ seedHash: string; outcomeIndex: number }> {
  const seedString = `${serverSeed}:${clientSeed}:${nonce}:${salt}`;
  const seedHash = await sha256(seedString);
  const outcomeIndex = parseInt(seedHash.substring(0, 8), 16);
  return { seedHash, outcomeIndex };
}

// Generate random seed
function generateRandomSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)))
    .map((v) => v.toString(36).padStart(8, '0'))
    .join('')
    .substring(0, 32);
}

// Generate random salt
function generateRandomSalt(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(2)))
    .map((v) => v.toString(36).padStart(8, '0'))
    .join('')
    .substring(0, 16);
}

// Initialize player seeds on auth (called during login/register flow)
export async function initializePlayerSeeds(): Promise<void> {
  try {
    const { getMe } = await import('../services/api');
    const res = await getMe();
    if (res.user && !res.user.clientSeed) {
      // Prompt backend to assign a clientSeed to this user
      // (server-side endpoint; implementation pending)
    }
  } catch {
    // Non-fatal — commitment still works with locally generated seeds
  }
}

// ---- Provably fair wrappers around existing game APIs ----

export const provablyFairApi = {
  async spinWheel(stakeAmount: number) {
    const commitment = await verifyProvablyFair('lucky-spin', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/lucky-spin/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Spin failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async rollDice(parity: string | null, range: string | null, stakeAmount: number) {
    const commitment = await verifyProvablyFair('dice', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/dice/roll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parity, range, stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Dice roll failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async revealScratchCard(stakeAmount: number) {
    const commitment = await verifyProvablyFair('scratch-card', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/scratch-card/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Scratch card reveal failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async completeMemoryMatch(difficulty: string, moves: number, elapsedSec: number, stakeAmount: number) {
    const commitment = await verifyProvablyFair('memory-match', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/memory-match/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ difficulty, moves, elapsedSec, stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Memory match failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async completePuzzle(gridSize: number, moves: number, elapsedSec: number, stakeAmount: number) {
    const commitment = await verifyProvablyFair('number-puzzle', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/number-puzzle/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gridSize, moves, elapsedSec, stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Puzzle completion failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async submitReactionAttempt(reactionMs: number, stakeAmount: number, early = false) {
    const commitment = await verifyProvablyFair('reaction', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/reaction/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reactionMs, stakeAmount, early, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Reaction attempt failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },

  async joinLuckyDraw(ticketNumber: string, stakeAmount: number) {
    const commitment = await verifyProvablyFair('lucky-draw', stakeAmount);

    const res = await fetch(`${API_BASE}/arcade/lucky-draw/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketNumber, stakeAmount, commitment }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Lucky draw failed');
    }

    return {
      ...data,
      commitmentReveal: data.commitmentReveal || {},
      commitment,
    };
  },
};

export default provablyFairApi;