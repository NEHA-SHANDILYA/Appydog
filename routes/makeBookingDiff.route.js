const express = require("express");
const axios = require("axios");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const makeBookDiffController = require("../models/makeBookingDiff.model");

router.post("/makeBookingDiff", makeBookDiffController.makeBookingDiff);


router.post("/booking_master", makeBookDiffController.booking_master);
// router.post("/booking_details", makeBookController.booking_details);
router.post("/booking_mapping", makeBookDiffController.booking_mapping);


module.exports = router;
