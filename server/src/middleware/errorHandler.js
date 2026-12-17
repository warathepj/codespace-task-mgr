'use strict';

function notFoundHandler(req, res) {
  res.status(404).json({
    error: { message: 'ไม่พบเส้นทางที่ร้องขอ' },
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Body parser errors (invalid JSON, payload too large, ...)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { message: 'ข้อมูล JSON ไม่ถูกต้อง' },
    });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: { message: 'ข้อมูลที่ส่งมามีขนาดใหญ่เกินกำหนด' },
    });
  }

  const status = Number.isInteger(err.status) ? err.status : 500;

  if (status >= 400 && status < 500 && err.expose) {
    return res.status(status).json({
      error: {
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // Never leak internal error details to clients.
  console.error('[error]', err);
  return res.status(500).json({
    error: { message: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' },
  });
}

module.exports = { notFoundHandler, errorHandler };
