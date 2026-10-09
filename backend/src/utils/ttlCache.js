/**
 * Small in-memory TTL cache with in-flight request de-duplication: if ten
 * requests ask for the same uncached key at once, the loader runs once.
 * Failures are never cached. Process-local; use Redis for multi-instance setups.
 */
export class TTLCache {
  #store = new Map();
  #inflight = new Map();
  #maxEntries;

  constructor({ maxEntries = 500 } = {}) {
    this.#maxEntries = maxEntries;
  }

  get size() {
    return this.#store.size;
  }

  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.#store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value, ttlMs) {
    if (ttlMs <= 0) return;
    this.#store.delete(key); // re-insert so Map order reflects write recency
    this.#store.set(key, { value, expiresAt: Date.now() + ttlMs });
    this.#evict();
  }

  /**
   * Return the cached value, or run `loader`, cache its result and return it.
   * @returns {Promise<{ value: any, cached: boolean }>}
   */
  async wrap(key, ttlMs, loader) {
    const hit = this.get(key);
    if (hit !== undefined) return { value: hit, cached: true };

    let pending = this.#inflight.get(key);
    if (!pending) {
      pending = Promise.resolve()
        .then(loader)
        .then((value) => {
          this.set(key, value, ttlMs);
          return value;
        })
        .finally(() => this.#inflight.delete(key));
      this.#inflight.set(key, pending);
    }
    return { value: await pending, cached: false };
  }

  clear() {
    this.#store.clear();
  }

  #evict() {
    if (this.#store.size <= this.#maxEntries) return;
    const now = Date.now();
    for (const [key, entry] of this.#store) if (entry.expiresAt <= now) this.#store.delete(key);
    while (this.#store.size > this.#maxEntries) this.#store.delete(this.#store.keys().next().value);
  }
}
