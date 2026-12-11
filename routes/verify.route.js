const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const verifyController = require('../controllers/verify.controller');

router.get('/update', verifyController.verifyEmail);

module.exports = router