const express = require('express');
const router = express.Router();
const menuController = require('../controllers/menuController');
const requireAdmin = require('../middleware/requireAdmin');

router.get('/', menuController.getAllItems);
router.get('/category/:catId', menuController.getItemsByCategory);
router.post('/', requireAdmin, menuController.addItem);
router.put('/:id', requireAdmin, menuController.updateItem);
router.delete('/:id', requireAdmin, menuController.deleteItem);

module.exports = router;