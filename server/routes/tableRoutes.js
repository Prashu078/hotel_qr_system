const express = require('express');
const router = express.Router();
const tableController = require('../controllers/tableController');
const requireAdmin = require('../middleware/requireAdmin');

router.post('/', requireAdmin, tableController.addTable);
router.get('/', requireAdmin, tableController.getAllTables);
router.get('/:id/qr', requireAdmin, tableController.generateQR);
router.get('/verify/:token', tableController.getTableByToken);

module.exports = router;