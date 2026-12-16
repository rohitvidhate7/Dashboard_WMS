export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  if (err?.code === 11000) {
    return res.status(409).json({
      message: 'Duplicate record rejected by database constraint.',
      details: err.keyValue || null
    });
  }
  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation failed.',
      details: Object.values(err.errors).map((e) => e.message)
    });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier format.' });
  }

  const status = err.statusCode || 500;
  if (status >= 500) {
    console.error('[ServerError]', err);
  }
  return res.status(status).json({
    message: err.message || 'Internal server error'
  });
}
