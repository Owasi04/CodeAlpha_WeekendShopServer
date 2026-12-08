/**
 * Consistent API error response helper.
 * Emits both structured `error: { code, message, details }` and top-level `message`
 * for backward compatibility with existing clients.
 */
function sendError(res, status, code, message, details) {
  const payload = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {})
    },
    message
  };
  return res.status(status).json(payload);
}

/**
 * Escapes special regular expression characters in untrusted search strings.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses positive integer pagination parameters with safe bounds.
 */
function parsePagination(query, defaultPageSize = 12, maxPageSize = 50) {
  const hasPagination = query.page !== undefined || query.pageSize !== undefined;
  const rawPage = Number(query.page);
  const rawPageSize = Number(query.pageSize);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize =
    Number.isInteger(rawPageSize) && rawPageSize > 0
      ? Math.min(rawPageSize, maxPageSize)
      : defaultPageSize;

  return { hasPagination, page, pageSize };
}

module.exports = {
  sendError,
  escapeRegex,
  parsePagination
};
