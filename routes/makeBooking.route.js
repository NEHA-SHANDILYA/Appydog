const express = require("express");
const axios = require("axios");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const makeBookController = require("../models/makeBooking.model");

router.post("/makeBookingSame", makeBookController.makeBookingSame);


router.post("/booking_master", makeBookController.booking_master);
// router.post("/booking_details", makeBookController.booking_details);
router.post("/booking_mapping", makeBookController.booking_mapping);


module.exports = router;
