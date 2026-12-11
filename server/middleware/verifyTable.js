const db = require('../config/db');

// POST me table_id aur token body se aate hain.
// GET me table_id URL ke :tableId se aur token ?token= se aata hai.
module.exports = (req, res, next) => {
  const body = req.body || {};
  const table_id = String(body.table_id || req.params.tableId || '');
  const token = String(body.token || req.query.token || '');

  if (!table_id || !token) {
    return res.status(400).json({ error: 'table_id and token are required' });
  }

  db.query(
    'SELECT table_id FROM tables_master WHERE table_id = ? AND qr_token = ?',
    [table_id, token],
    (err, results) => {
      if (err) return res.status(500).json({ error: err.message });
      if (results.length === 0) {
        return res.status(403).json({ error: 'Invalid QR code. Please scan the QR on your table again.' });
      }
      next();
    }
  );
};