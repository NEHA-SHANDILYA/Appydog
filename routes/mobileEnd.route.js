const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const multer = require("multer");
const multerS3 = require('multer-s3');
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, "uploads/");
    },
    filename: function (req, file, cb) {
      cb(null, file.originalname);
    },
  });
const upload = multer({ storage: storage });

// const bookingController = require('../controllers/booking.controller');
const mobileController = require('../models/mobileEnd.model');

router.post('/register', mobileController.Register);
router.post('/login', mobileController.userLogin);
router.get('/previous-booking', mobileController.previous);
router.get('/upcoming-booking', mobileController.upcoming);
router.post('/owner_calendar_booking', mobileController.owner_calendar);
router.post('/edit_booking', mobileController.edit_booking);
router.post('/dog-remove', mobileController.deleteDog);
router.get('/dog-list', mobileController.getDogDetails);
router.post('/dog-edit', mobileController.dog_edit);

router.post('/dog-register', mobileController.insertDog);
router.post('/walker-list', mobileController.walker_list1);
router.post('/v2/walker-list', mobileController.walker_list);
router.post('/re_occuring_order_data', mobileController.previous_reoccuring);
router.post('/check_owner_reoccurring_orders', mobileController.reoccuring_counts);

router.get('/userprofile', mobileController.user_profile);
router.post('/edit-profile', mobileController.edit_profile);
router.get('/logout', mobileController.Logout);

router.post('/create-booking', mobileController.create_booking);
router.post('/get_user_address', mobileController.getAddress);
router.get('/upcoming-booking-overnight', mobileController.upcomingOvernight);

router.post('/insertPayCredentials', mobileController.insertPaymentCredentials);
router.put('/paymentCredentials', mobileController.paymentCredentials);
router.get('/getPaymentCredentials', mobileController.getPaymentCredentials);

router.post('/my_client', mobileController.my_client);
router.post('/view_client_order', mobileController.view_client_order);
router.post('/check_invites_booking', mobileController.checkInvites);
router.post('/holidays_calendar', mobileController.holidays_calendar);
router.post('/holidays_my_calendar', mobileController.myHolidays_calendar);
router.post('/holidays_submit_holiday', mobileController.add_Holidays);
router.post('/client_order', mobileController.client_order);

router.post('/notifications_new', mobileController.notifications_new);
router.post('/booking_summary', mobileController.booking_summary);

router.post('/accept_booking', mobileController.acceptall);
router.post('/resign_admin', mobileController.reassign_admin);
router.post('/resign_otherwalker', mobileController.resign_otherwalker);
router.post('/my_clients_edit_note', mobileController.my_clients_edit_note);
router.post('/holidays_walkers_for_day', mobileController.holidays_walkers_for_day);
router.post('/my_booking', mobileController.my_booking);
router.post('/my_bookings_listview', mobileController.my_bookings_listview);
router.post('/walker_calendar_booking', mobileController.walker_calendar_booking);
router.post('/re_occuring_order', mobileController.re_occuring_order);
router.post('/new_re_occuring_order_data', mobileController.re_occuring_order_data);  
router.post('/new_check_owner_reoccurring_orders', mobileController.check_owner_reoccurring_orders);
router.post('/notifications', mobileController.notifications);
router.post('/edit_walker_booking', mobileController.edit_walker_booking);
router.post('/cancel_walker_booking_multi_bookings', mobileController.cancel_walker_booking_multi_bookings);
router.post('/resign_admin_walker_multi_bookings', mobileController.resign_admin_walker_multi_bookings);
router.post('/cancel_booking', mobileController.cancelOwner);
router.post('/today_booking', mobileController.today_booking);
router.post('/work_completed', mobileController.work_completed);
router.post('/holidays_remove_holiday', mobileController.holidays_remove_holiday);
router.post('/resign_otherwalker_walker_multi_bookings', mobileController.resign_otherwalker_walker_multi_bookings);
router.get('/upcoming-booking-normal', mobileController.upcomingNormal);
router.post('/my_transaction_new', mobileController.my_transaction_new);
router.post('/uploadProfileImage', mobileController.uploadPic);
router.post('/previous_earning', mobileController.previous_earning);
router.post('/cancel_walker_booking', mobileController.cancel_walker_booking);
router.post('/my_transaction_details', mobileController.my_transaction_details);
router.post('/resign_admin_walker', mobileController.resign_admin_walker);
router.post('/resign_otherwalker_walker', mobileController.resign_otherwalker_walker);
router.post('/delete_re_occuring_order', mobileController.delete_re_occuring_order);
router.post('/edit_re_occuring_order', mobileController.edit_re_occuring_order);

router.post('/payment', mobileController.mobileBookings);
router.post('/s3-upload', upload.single("file"),mobileController.s3UploadHandler);
router.get('/deleteUserById/:id', mobileController.deleteUserById);

router.post('/previous_earning_details', mobileController.previousEarningDetails);
router.get('/redirectcustomer', mobileController.redirectcustomer);


module.exports = router