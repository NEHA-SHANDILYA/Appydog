const express = require('express');
const axios = require('axios');
const router = express.Router();
const auth = require('../middleware/auth.middleware');
const servicesController = require('../models/services.model');

router.get('/allService', servicesController.allServices);
router.get('/allService/:id', servicesController.servicesById);
router.post('/allServices', servicesController.insertService);
router.put('/dltService/:serviceId', servicesController.deleteService);
router.put('/updService/:serviceId', servicesController.updateServiceById);
// admin login
router.post('/adminLogin', servicesController.adminLogin);
router.post('/adminEditProfile', servicesController.adminEditProfile);
router.get('/adminProfile', servicesController.adminProfile);


module.exports = router