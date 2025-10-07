const express = require('express');
const { body, param } = require('express-validator');
const router = express.Router();
const auth = require('../middleware/auth');
const ctrl = require('../controllers/inventoryController');

router.post('/', auth, [
  body('itemName').notEmpty(),
  body('stockQty').optional().isNumeric(),
  body('price').optional().isNumeric(),
  body('threshold').optional().isNumeric()
], ctrl.createItem);

router.put('/:id', auth, [
  param('id').isMongoId()
], ctrl.editItem);

router.delete('/:id', auth, [
  param('id').isMongoId()
], ctrl.deleteItem);

router.get('/', auth, ctrl.listItems);
router.get('/low', auth, ctrl.lowStock);

module.exports = router;
