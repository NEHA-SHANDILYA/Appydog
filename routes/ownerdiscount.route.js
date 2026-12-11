const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
// const bookingController = require('../controllers/booking.controller');
const discountController = require('../models/ownerdiscount.model');

router.get('/allDiscount', discountController.alldiscounts);
router.get('/ownerdrp', discountController.ownerUsers);
router.put('/delDiscount/:ids', discountController.markAsDeleted);
router.post('/allDiscounts', discountController.insertOwnerdiscount);

router.get('/PendingCounts', discountController.PendingCounts);
router.get('/CompletedCounts', discountController.CompletedCounts);
router.get('/IncompletedCounts', discountController.IncompletedCounts);
router.get('/dashboard', discountController.dashboard);

router.get('/serviceMonthly', discountController.serviceMonthly);
router.get('/weeklyService', discountController.weeklyService);
router.get('/weeklyWalkerUtility', discountController.weeklyWalkerUtility);
router.get('/inactiveUsers', discountController.inactiveUsers);

router.post('/fireNotification1', discountController.fireNotification1);

module.exports = router