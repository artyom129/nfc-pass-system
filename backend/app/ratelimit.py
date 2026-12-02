"""A tiny in-memory sliding-window rate limiter.

Good enough for a single-process deployment to blunt brute-forcing and floods.
Several workers would each keep their own counters; a real multi-worker setup
would use a shared store (Redis) instead.
"""

import threading
import time
from collections import defaultdict


class RateLimiter:
    def __init__(self, max_hits: int, window_seconds: float, max_keys: int = 10_000) -> None:
        self._max = max_hits
        self._window = window_seconds
        self._max_keys = max_keys
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()
        self._last_sweep = time.monotonic()

    def _recent(self, key: str, now: float) -> list[float]:
        return [t for t in self._hits.get(key, ()) if now - t < self._window]

    def _sweep(self, now: float) -> None:
        """Drops stale keys so memory can't grow without bound under a spray of keys."""
        if now - self._last_sweep < self._window and len(self._hits) < self._max_keys:
            return
        self._last_sweep = now
        for key in [k for k, v in self._hits.items() if not v or now - v[-1] >= self._window]:
            del self._hits[key]
        if len(self._hits) >= self._max_keys:
            # Still full of live keys: forget the oldest half rather than grow forever.
            by_age = sorted(self._hits, key=lambda k: self._hits[k][-1])
            for key in by_age[: len(by_age) // 2]:
                del self._hits[key]

    def check(self, key: str) -> bool:
        """Records an attempt for `key`; returns True if it is within the limit."""
        now = time.monotonic()
        with self._lock:
            self._sweep(now)
            recent = self._recent(key, now)
            recent.append(now)
            self._hits[key] = recent
            return len(recent) <= self._max

    def is_blocked(self, key: str) -> bool:
        """True if `key` has already used up its window, without recording anything."""
        now = time.monotonic()
        with self._lock:
            return len(self._recent(key, now)) >= self._max

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()
