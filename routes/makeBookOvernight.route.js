const express = require("express");
const axios = require("axios");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const makeBookNightController = require("../models/makeBookOvernight.model");

router.post("/makeBookingOvernight", makeBookNightController.makeBookingOvernight);


router.post("/booking_master", makeBookNightController.booking_master);
// router.post("/booking_details", makeBookController.booking_details);
router.post("/booking_mapping", makeBookNightController.booking_mapping);


module.exports = router;
