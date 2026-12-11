const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
// const bookingController = require('../controllers/booking.controller');
const bookingController = require('../models/booking.model');

router.get('/allBookings', bookingController.allbookings);
router.get('/allOwners', bookingController.allowners);
router.get('/allWalkers', bookingController.allwalkers);
router.get('/allServices', bookingController.allservices);
router.get('/allBooktype', bookingController.allbookingtype);
router.put('/allDelid/:id', bookingController.updateBookingById); 
router.put('/bookingss', bookingController.updwalker);
// updwalker uses owner_walker_mapping id
router.get('/allBookings/:id', bookingController.bookingById);
router.put('/isDel/:bookingIds', bookingController. markBookingAsDeleted);
//  use booking detail unique id
router.post('/allAllbookDate', bookingController.getdateallbookingById);
// PENDING...
router.get('/allPending', bookingController.viewpending);
router.put('/allcancel/:bookingIds', bookingController.cancelall);
router.put('/pendAssign/:bookingId', bookingController.reassign);
router.put('/allaccept/:bookingIds', bookingController.acceptall);
router.put('/delp/:bookingId', bookingController.deletePend);
router.get('/allPending/:bookingId', bookingController.getPendById);
router.get('/allPenDate', bookingController.getdatePendById);
// REOCCURING.....
router.get('/allReoccur', bookingController.getreoccur);
router.put('/isDelreoccur/:bookingIds', bookingController. markBookingDeletedreoccur);
router.put('/reassignbooking', bookingController.reassignWalker);

router.get('/getReoccurByIdReassign/:bookingIds', bookingController.getReoccurByIdReassign);

    //  view
router.get('/allReoccur/:bookingId', bookingController.getReoccurById);
router.put('/updreoc/:uniqueId', bookingController.updateReoccurById);
router.put('/updDiscount', bookingController.updateDiscountById);
router.put('/delreoc/:uniqueId', bookingController.deleteReoccurById);
router.put('/reassignWalkerss', bookingController.reassignWalkerss);
// router.put('/reassignWalkerss/:bookingId', bookingController.reassignWalkerss);
//    edit
router.get('/getReoccur/:bookingId', bookingController.getreoccurEdit);
router.get('/getReoccuring/:uniqueId', bookingController.getreoccurUnique);

router.put('/DeleteEdit', bookingController.deleteReoccurByIdDate);
router.put('/assignBooking', bookingController.walkerAssign);
router.get('/allReoccurDate', bookingController.getdateReoccurById);
// Incomplete booking
router.get('/allIncomplBookings', bookingController. allincompbookings);
router.put('/isMarkComp/:bookingIds', bookingController. markIncomAsCompl);
router.put('/delincom/:bookingId', bookingController.deleteIncBooking);
router.put('/updInc', bookingController.updateIncBookingById);
router.get('/allsubIncDate', bookingController.getdateIncomById);
// complete booking
router.get('/allcompbooking', bookingController.allcompbookings);
router.put('/delcomp/:bookingId', bookingController.deleteComBooking);
router.put('/updCom', bookingController.updateComBookingById);
router.get('/allComDate', bookingController.  getdateComById);
// submit-complete
router.get('/allsubCom', bookingController.getsubcom);
router.get('/allsubCompleted', bookingController.getsubcomById);
router.put('/delSub/:uniqueId', bookingController.delSubByIdDate);
router.put('/updateSub', bookingController.amountbydate);
router.get('/allsubDate', bookingController. getdateesubcomById);
// Processed booking
router.get('/allProcessed', bookingController.getProcessedBooking);
router.get('/allProcessedDate', bookingController.getdateProcessById);
router.get('/allProcessed/:id', bookingController. getProceesedById);
//  MAKE A BOOKING
router.get('/makeBooking', bookingController.makebookings);
router.get('/makeBooking/:id', bookingController.makeBookingById);
// SAME SCHEDULE
// router.post('/sameBooking', bookingController.insertSameSch);


module.exports = router