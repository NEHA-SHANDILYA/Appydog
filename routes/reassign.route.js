const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const reassignController = require('../models/reassign.model');

router.get('/reassignData', reassignController.allTable);
router.put('/requestAssign/:bookingId', reassignController.requestAssign);
router.get('/getbyId', reassignController.getbyId);
router.put('/approved/:bookingId', reassignController.requestAssignApprov);
router.put('/rejected/:bookingId', reassignController.requestAssignReject);
router.post('/check-walker', reassignController.availableWalker);
router.post('/adminRequestTable', reassignController.adminRequestTable);
router.post('/check-walkerSame', reassignController.availableWalkerSameSchedule);



module.exports = router