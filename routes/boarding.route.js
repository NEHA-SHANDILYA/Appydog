const express = require('express');
const router = express.Router();
const dogBoardingController = require('../models/boarding.model');

// Create a new dog boarding entry
router.post('/boarding', dogBoardingController.insertDogBoarding);

// Retrieve all dog boarding entries
router.get('/boarding', dogBoardingController.getAllDogBoardings);

// Retrieve a dog boarding entry by ID
router.get('/boarding/:id', dogBoardingController.getDogBoardingById);

// Update a dog boarding entry by ID
router.put('/boarding/:id', dogBoardingController.updateDogBoarding);

// Delete a dog boarding entry by ID (soft delete)
router.delete('/boarding/:id', dogBoardingController.deleteDogBoarding);

router.post('/send_pdf', dogBoardingController.send_pdf);

module.exports = router;
