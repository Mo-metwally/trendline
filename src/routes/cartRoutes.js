const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');

router.get('/', (req, res) => cartController.getCart(req, res));
router.post('/items', (req, res) => cartController.addItem(req, res));
router.patch('/items/:id', (req, res) => cartController.updateItem(req, res));
router.delete('/items/:id', (req, res) => cartController.removeItem(req, res));
router.patch('/bundles/:bundleId', (req, res) => cartController.updateBundleGroup(req, res));
router.delete('/bundles/:bundleId', (req, res) => cartController.removeBundleGroup(req, res));
router.delete('/', (req, res) => cartController.clearCart(req, res));

module.exports = router;
