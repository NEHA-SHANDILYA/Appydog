const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const Payment = require('../models/payment.model');

router.post('/', Payment.makePayment);
router.get('/statusPayment/:transactionId', Payment.statusPayment);


module.exports = router