"""A tiny in-memory fixed-window rate limiter for the login endpoint.

Good enough for a single-process demo to blunt password brute-forcing. A real
deployment behind several workers would use a shared store (Redis) instead.
"""

import threading
import time
from collections import defaultdict


class RateLimiter:
    def __init__(self, max_hits: int, window_seconds: float) -> None:
        self._max = max_hits
        self._window = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def check(self, key: str) -> bool:
        """Records an attempt for `key`; returns True if it is within the limit."""
        now = time.monotonic()
        with self._lock:
            recent = [t for t in self._hits[key] if now - t < self._window]
            recent.append(now)
            self._hits[key] = recent
            return len(recent) <= self._max

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()
