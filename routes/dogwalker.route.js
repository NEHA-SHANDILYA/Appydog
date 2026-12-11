const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
// const bookingController = require('../controllers/booking.controller');
const walkerController = require('../models/dogwalker.model');

router.get('/walkers', walkerController.walkers);
router.get('/walkers/:id', walkerController.getWalkerById);
router.put('/dltwalkers/:id', walkerController.dltWalkerDetls);
router.put('/updwalkers/:walkerId', walkerController.updateWalker);
router.post('/addwalkers', walkerController.insertWalker);
router.get('/booking/:id/csv', walkerController.pdf);
router.get('/categoryWalkers', walkerController.getCategory);
router.get('/categoryWalkers/:id', walkerController.getCategoryById);

router.put('/category/:id', walkerController.updateCategory);
router.post('/addcategories', walkerController.insertCategory);
router.put('/dltcategories/:id', walkerController. deleteCategory);
router.get('/walkerComm', walkerController.walkerCommission);
router.get('/walkerComm/:id', walkerController.walkerComById);

router.post('/submitCommission', walkerController.submitCommission);
router.get('/getWalker/:id', walkerController. walkerById);

router.put('/updwb/:Walker_Id', walkerController.updateCommission);
router.put('/dltwalkerband/:id', walkerController.  deleteCommision);
router.get('/category', walkerController.category);
router.get('/walkerss', walkerController.walkerusers);
// walker-holidays
router.post('/holidays', walkerController.insertHoliday);
router.get('/recentholidays', walkerController.walkersRequest);
router.put('/holiday/:holIds', walkerController.markDeletedrequest);
//    holiday calender
router.get('/holiday/:date', walkerController.holiday);
router.get('/holidayGet', walkerController.holidayGet);
router.post('/holidayCount', walkerController.holidayCount);

router.put('/holidayDel/:id/:date', walkerController.holidayDel);

// revenue
router.post('/walkerRevenue', walkerController. walkerRevenue);
router.post('/walkerRevenueDate', walkerController. walkerRevenueDate);






module.exports = router