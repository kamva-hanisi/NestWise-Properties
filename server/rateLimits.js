const maxClients = 10_000;

export function rateLimit({ max, windowMs, message, clock = Date.now }) {
  const clients = new Map();
  let nextCleanup = 0;

  return (req, res, next) => {
    const now = clock();
    if (now >= nextCleanup) {
      for (const [ip, bucket] of clients) {
        if (bucket.until <= now) clients.delete(ip);
      }
      nextCleanup = now + 60_000;
    }

    const ip = req.ip || req.socket.remoteAddress;
    let bucket = clients.get(ip);
    if (!bucket || bucket.until <= now) {
      if (!bucket && clients.size >= maxClients) {
        return res.set("Retry-After", "60").status(429).json({ message });
      }
      bucket = { count: 0, until: now + windowMs };
      clients.set(ip, bucket);
    }
    if (bucket.count >= max) {
      const retryIn = Math.max(1, Math.ceil((bucket.until - now) / 1000));
      return res.set("Retry-After", String(retryIn)).status(429).json({ message });
    }
    bucket.count += 1;
    return next();
  };
}
