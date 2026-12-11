const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
// const bookingController = require('../controllers/booking.controller');
const usersController = require('../models/dogusers.model');

router.get('/dogOwner', usersController.owners);
router.get('/dogOwner/:id', usersController.ownersById);
router.put('/delOwner/:id', usersController.deleteDetails);
router.put('/updOwner/:ownerId', usersController.updateOwner);
router.post('/dogOwners', usersController.insertOwner);
router.post('/insertDog', usersController.insertDog);
router.put('/updDog/:dogOwnerId/:id', usersController.updateDogInfo);
router.put('/delDog/:dogOwnerId/:id', usersController.deleteDogDetails);
router.get('/dogOwners/:id', usersController.ownerById);
// walker calender
router.post('/walkerCalender/:id', usersController.walkerCalender);
router.post('/walkerCalenders', usersController.walkerCalenders);
router.get('/walkCal', usersController.walkCal);
router.get('/walkCalender/:bookingDate', usersController.walkCalDate);



router.get('/ownCal', usersController.ownCal);
router.get('/ownCalDate/:bookingDate', usersController.ownCalDate);
router.post('/ownerCalender/:id', usersController.ownerCalender);
router.post('/ownerCalenders', usersController.ownerCalenders);


module.exports = router