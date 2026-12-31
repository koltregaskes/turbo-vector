/**
 * CrazyGames SDK wrapper for Turbo Vector.
 *
 * The CrazyGames SDK v3 script is loaded via `index.html`. When the game runs
 * outside the CrazyGames iframe (local dev, GitHub Pages, etc.) the global
 * `CrazyGames` is undefined and every call here becomes a safe no-op.
 *
 * Lifecycle contract:
 *   - call `crazyGameplayStart()` when an actual race begins
 *   - call `crazyGameplayStop()` when the race ends, pauses, or returns to menu
 */

interface CrazyGamesGameModule {
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
}

interface CrazyGamesSDK {
  game?: CrazyGamesGameModule;
  init?: () => Promise<unknown>;
}

interface CrazyGamesGlobal {
  SDK?: CrazyGamesSDK;
}

declare global {
  interface Window {
    CrazyGames?: CrazyGamesGlobal;
  }
}

let gameplayActive = false;
let startDelivered = false;
let sdkReadyPromise: Promise<boolean> | null = null;
let sdkRetryAfter = 0;
const SDK_RETRY_BACKOFF_MS = 30_000;

function getSdk(): CrazyGamesSDK | null {
  if (typeof window === "undefined") return null;
  return window.CrazyGames?.SDK ?? null;
}

function ensureSdkReady(): Promise<boolean> | null {
  const sdk = getSdk();
  if (!sdk || typeof sdk.init !== "function") return null;
  if (sdkReadyPromise) return sdkReadyPromise;
  if (Date.now() < sdkRetryAfter) return Promise.resolve(false);
  sdkReadyPromise = Promise.resolve()
    .then(() => sdk.init!())
    .then(() => true)
    .catch((error) => {
      sdkReadyPromise = null;
      sdkRetryAfter = Date.now() + SDK_RETRY_BACKOFF_MS;
      console.warn("[crazygames] SDK init failed:", error);
      return false;
    });
  return sdkReadyPromise;
}

function callWhenReady(call: () => void) {
  const ready = ensureSdkReady();
  if (!ready) {
    call();
    return;
  }
  void ready.then((ok) => {
    if (ok) call();
  });
}

export function crazySdkWarmup(): void {
  ensureSdkReady();
}

export function crazyGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  callWhenReady(() => {
    if (!gameplayActive) return;
    try {
      getSdk()?.game?.gameplayStart?.();
      startDelivered = true;
    } catch (error) {
      console.warn("[crazygames] gameplayStart failed:", error);
    }
  });
}

export function crazyGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  callWhenReady(() => {
    if (!startDelivered) return;
    startDelivered = false;
    try {
      getSdk()?.game?.gameplayStop?.();
    } catch (error) {
      console.warn("[crazygames] gameplayStop failed:", error);
    }
  });
}

export function crazyHappytime(): void {
  callWhenReady(() => {
    try {
      getSdk()?.game?.happytime?.();
    } catch (error) {
      console.warn("[crazygames] happytime failed:", error);
    }
  });
}

export function isCrazyGamesEnvironment(): boolean {
  return getSdk() !== null;
}
