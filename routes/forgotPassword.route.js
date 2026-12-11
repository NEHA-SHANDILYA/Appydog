const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
// const bookingController = require('../controllers/booking.controller');
const forgotPassword = require('../models/forgotPassword.model');

router.get('/api/reset-password', forgotPassword.resetPage);

router.get('/api/reset/:token', forgotPassword.resetToken);

router.post('/api/sendLinkForgot', forgotPassword.forgot_password);

router.get('/api/set-new-password', forgotPassword.reset_password);






module.exports = router