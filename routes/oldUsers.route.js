const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const oldUsers = require('../models/oldUsers.model');

router.get('/oldUsers', oldUsers.oldUsers);
router.get('/oldUsers/:id', oldUsers.oldUsersById);
router.get('/updateAddress', oldUsers.updateAddr);
router.get('/deviceToken', oldUsers.deviceToken);


router.get('/getDog/:id', oldUsers.getDog);
router.put('/dogDelete/:dogOwnerId/:id', oldUsers.deleteDogDetails);

router.get('/oldbyID/:userID/:userType', oldUsers.oldbyID);

module.exports = router