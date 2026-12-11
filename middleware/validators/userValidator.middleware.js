const { body } = require('express-validator');
const Role = require('../../utils/userRoles.utils');


exports.createUserSchema = [
    body('MiddleName')
        .optional({nullable: true})
        .isAlpha()
        .withMessage('Must be only alphabetical chars')
        .isLength({ min: 3 })
        .withMessage('Must be at least 3 chars long'),
    body('FirstName')
        .exists()
        .withMessage('Your first name is required')
        .isAlpha()
        .withMessage('Must be only alphabetical chars')
        .isLength({ min: 3 })
        .withMessage('Must be at least 3 chars long'),
    body('LastName')
        .exists()
        .withMessage('Your last name is required')
        .isAlpha()
        .withMessage('Must be only alphabetical chars')
        .isLength({ min: 3 })
        .withMessage('Must be at least 3 chars long'),
    body('EmailId')
        .exists()
        .withMessage('Email is required')
        .isEmail()
        .withMessage('Must be a valid email'),
    body('MobileNumber')
        .exists()
        .withMessage('Mobile phone is required')
        .isMobilePhone()
        .withMessage('Must be a valid Phone'),
    body('RoleId')
         .exists()
        .withMessage('Role id is required')
        .withMessage('Invalid Role type'),
    body('Password')
        .exists()
        .withMessage('Password is required')
        .notEmpty()
        .isLength({ min: 6 })
        .withMessage('Password must contain at least 6 characters')
        .isLength({ max: 10 })
        .withMessage('Password can contain max 10 characters'),
    
    body('DateOfBirth')
        .exists()
        .withMessage('Your Date of birth is required')
        .trim()
        // Validate DOB to be a valid date
        .isDate()
        .withMessage('Must be a valid date') 
];

exports.updateUserSchema = [
    body('MiddleName')
    .optional({nullable: true})
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('FirstName')
    .exists()
    .withMessage('Your first name is required')
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('LastName')
    .exists()
    .withMessage('Your last name is required')
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('EmailId')
    .exists()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Must be a valid email'),
body('RoleId')
    .exists()
    .withMessage('Role id is required')
    .isIn([Role.Partner])
    .withMessage('Invalid Role type'),
    body('Password')
        .exists()
        .withMessage('Password is required')
        .notEmpty()
        .isLength({ min: 6 })
        .withMessage('Password must contain at least 6 characters')
        .isLength({ max: 10 })
        .withMessage('Password can contain max 10 characters'),

    body('DateOfBirth')
    .exists()
    .withMessage('Your Date of birth is required')
    .trim()
    // Validate DOB to be a valid date
    .isDate()
    .withMessage('Must be a valid date') ,
    body()
        .custom(value => {
            return !!Object.keys(value).length;
        })
        .withMessage('Please provide required field to update')
        .custom(value => {
            const updates = Object.keys(value);
            const allowUpdates = ['FirstName', 'MiddleName', 'LastName', 'Password', 'DateOfBirth', 'RoleId', 'RoleName', 'DateOfJoining', 'EmailId', 'CountryCode', 'MobileNumber', 
            'LicenseNumber','IsVerified', 'City', 'State','Country', 'Address1', 'Address2', 'PinCode', 
            'ReferralCode', 'ProfilePicPath', 'IsActive', 'ManagerId','SignupTypeDirect'];
            return updates.every(update => allowUpdates.includes(update));
        })
        .withMessage('Invalid updates!')
];
exports.updateUserSchema1 = [
    body('MiddleName')
    .optional({nullable: true})
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('FirstName')
    .exists()
    .withMessage('Your first name is required')
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('LastName')
    .exists()
    .withMessage('Your last name is required')
    .isAlpha()
    .withMessage('Must be only alphabetical chars'),
body('EmailId')
    .exists()
    .withMessage('Email is required')
    .withMessage('Must be a valid email'),
    
    body('MobileNumber')
        .exists()
        .withMessage('Mobile phone is required')
        .isMobilePhone()
        .withMessage('Must be a valid Phone'),
body('RoleId')
    .exists()
    .withMessage('Role id is required')
    .isIn([Role.Partner])
    .withMessage('Invalid Role type'),
// body('Password')
//     .exists()
//     .withMessage('Password is required')
//     .notEmpty()
//     .isLength({ min: 6 })
//     .withMessage('Password must contain at least 6 characters')
//     .isLength({ max: 10 })
//     .withMessage('Password can contain max 10 characters'),

    body('DateOfBirth')
    .exists()
    .withMessage('Your Date of birth is required')
    .trim()
    // Validate DOB to be a valid date
    .isDate()
    .withMessage('Must be a valid date') ,
    body()
        .custom(value => {
            return !!Object.keys(value).length;
        })
        .withMessage('Please provide required field to update')
        .custom(value => {
            const updates = Object.keys(value);
            const allowUpdates = ['FirstName', 'MiddleName', 'LastName', 'Password', 'DateOfBirth', 'RoleId', 'RoleName', 'DateOfJoining', 'EmailId', 'CountryCode', 'MobileNumber', 
            'LicenseNumber','IsVerified', 'City', 'State','Country', 'Address1', 'Address2', 'PinCode', 
            'ReferralCode', 'ProfilePicPath', 'IsActive', 'ManagerId','SignupTypeDirect'];
            return updates.every(update => allowUpdates.includes(update));
        })
        .withMessage('Invalid updates!')
];
exports.validateLogin = [
    body('EmailId')
        .exists()
        .withMessage('Email is required')
        .isEmail()
        .withMessage('Must be a valid email'),
    body('Password')
        .exists()
        .withMessage('Password is required')
        .notEmpty()
        .withMessage('Password must be filled')
];
