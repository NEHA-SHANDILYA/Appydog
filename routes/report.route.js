const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const reportController = require('../models/report.model');


router.post('/reportowner/:id', reportController.reportOwners);
router.post('/reportwalker/:id', reportController.reportWalkers);
router.get('/drp-walker', reportController.walkerdrps);
router.get('/drp-owner', reportController.ownerdrps);

module.exports = router