const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const verifyTable = require('../middleware/verifyTable');
const requireAdmin = require('../middleware/requireAdmin');

router.post('/', verifyTable, orderController.createOrder);
router.get('/', requireAdmin, orderController.getAllOrders);
router.get('/table/:tableId', verifyTable, orderController.getOrdersByTable);
router.get('/:id', requireAdmin, orderController.getOrderById);
router.put('/:id/status', requireAdmin, orderController.updateOrderStatus);

module.exports = router;