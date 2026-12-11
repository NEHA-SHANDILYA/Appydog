const express = require('express');
const router= express.Router();

const {notificationHelper} = require('../utils/helper/notification');


router.post('/global-notification', notificationHelper);



module.exports = router;