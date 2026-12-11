const db = require('../config/db');

// Create new order (customer places order)
exports.createOrder = (req, res) => {
  const { table_id, items } = req.body;
  // items = [{ item_id: 1, quantity: 2 }]  (price client se nahi lenge)

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const validItems = items.every(i =>
    Number.isInteger(Number(i.item_id)) &&
    Number.isInteger(Number(i.quantity)) &&
    Number(i.quantity) > 0 && Number(i.quantity) <= 50
  );
  if (!validItems) {
    return res.status(400).json({ error: 'Invalid item or quantity' });
  }

  const ids = [...new Set(items.map(i => Number(i.item_id)))];

  // Asli price database se, sirf available items
  db.query(
    'SELECT item_id, price FROM menu_item WHERE item_id IN (?) AND is_available = 1',
    [ids],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });

      if (rows.length !== ids.length) {
        return res.status(400).json({ error: 'One or more items are not available' });
      }

      const priceMap = {};
      rows.forEach(r => { priceMap[r.item_id] = Number(r.price); });

      const orderItems = items.map(i => ({
        item_id: Number(i.item_id),
        quantity: Number(i.quantity),
        price: priceMap[Number(i.item_id)]
      }));
      const total = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

      db.query('INSERT INTO orders (table_id, total) VALUES (?, ?)', [table_id, total], (err2, result) => {
        if (err2) return res.status(500).json({ error: err2.message });

        const order_id = result.insertId;
        const orderItemsData = orderItems.map(i => [order_id, i.item_id, i.quantity, i.price]);

        db.query('INSERT INTO order_item (order_id, item_id, quantity, price) VALUES ?', [orderItemsData], (err3) => {
          if (err3) return res.status(500).json({ error: err3.message });
          res.json({ message: 'Order placed successfully', order_id, total });
        });
      });
    }
  );
};

// Get all orders (admin/kitchen use)
exports.getAllOrders = (req, res) => {
  const query = `
    SELECT o.order_id, o.table_id, t.table_no, o.status, o.total, o.created_at
    FROM orders o
    JOIN tables_master t ON o.table_id = t.table_id
    ORDER BY o.created_at DESC
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

// Get single order with items (order details)
exports.getOrderById = (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT oi.id, oi.quantity, oi.price, mi.name
    FROM order_item oi
    JOIN menu_item mi ON oi.item_id = mi.item_id
    WHERE oi.order_id = ?
  `;
  db.query(query, [id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
};

// Update order status (kitchen/admin use)
exports.updateOrderStatus = (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // 'pending' | 'preparing' | 'served'
  if (!['pending', 'preparing', 'served'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  db.query('UPDATE orders SET status = ? WHERE order_id = ?', [status, id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Order status updated' });
  });
};

// Get orders by table (customer tracking)
// Customer apne table ke recent orders dekhta hai (items ke saath)
exports.getOrdersByTable = (req, res) => {
  const { tableId } = req.params;
  const query = `
    SELECT o.order_id, o.status, o.total, o.created_at, oi.quantity, mi.name
    FROM orders o
    JOIN order_item oi ON oi.order_id = o.order_id
    JOIN menu_item mi ON mi.item_id = oi.item_id
    WHERE o.table_id = ? AND o.created_at > NOW() - INTERVAL 4 HOUR
    ORDER BY o.order_id DESC, oi.id ASC
  `;
  db.query(query, [tableId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const orders = [];
    const byId = {};
    rows.forEach(r => {
      if (!byId[r.order_id]) {
        byId[r.order_id] = {
          order_id: r.order_id, status: r.status, total: r.total,
          created_at: r.created_at, items: []
        };
        orders.push(byId[r.order_id]);
      }
      byId[r.order_id].items.push({ name: r.name, quantity: r.quantity });
    });
    res.json(orders);
  });
};