const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const verifyTable = require('../middleware/verifyTable');
const requireAdmin = require('../middleware/requireAdmin');

router.post('/', verifyTable, serviceController.createRequest);
router.get('/', requireAdmin, serviceController.getAllRequests);
router.put('/:id/status', requireAdmin, serviceController.updateRequestStatus);

module.exports = router;