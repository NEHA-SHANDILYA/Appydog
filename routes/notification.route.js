const express = require("express");
const axios = require("axios");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
// const bookingController = require('../controllers/booking.controller');
const mailController = require("../models/notification.model");

router.post("/mail", mailController.mail);
router.post("/", mailController.fireNotification);
router.get("/UserNotification", mailController.UserNotification);
router.get("/titleDrp", mailController.titleDrp);
router.get("/titleDrp/:id", mailController.titleDrpByid);
router.delete("/deleteNotification/:id", mailController.deleteNotification);


// admin
router.get("/AdminNotification", mailController.AdminNotification);
router.put("/deleteNotifiAdmin/:id", mailController.deleteNotifiAdmin);
module.exports = router;
