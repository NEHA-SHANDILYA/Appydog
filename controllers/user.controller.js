const UserModel = require('../models/user.model');
const HttpException = require('../utils/HttpException.utils');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const randtoken = require('rand-token');
var nodemailer = require('nodemailer');
dotenv.config();
const logger = require('../logger');
/******************************************************************************
 *                              User Controller
 ******************************************************************************/


class UserController {
    getAllUsers = async (req, res, next) => {
        let userList = await UserModel.find(req.query);
        if (!userList.length) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Users not found"
            }
            logger.error(req.originalUrl, { res: result1, type: 'res' });
            res.send(result1);
        }

        userList = userList.map(user => {
            const { Password, ...userWithoutPassword } = user;
            return userWithoutPassword;
        });
        logger.info(req.originalUrl, { res: userList, type: 'res' });

        res.send(userList);
    };

    getUserById = async (req, res, next) => {
        const user = await UserModel.findOne({ id: req.params.id });
        if (!user) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Users not found"
            }
            res.send(result1);
        }

        const { Password, ...userWithoutPassword } = user;
        logger.info(req.originalUrl, { res: userWithoutPassword, type: 'res' });
        res.send(userWithoutPassword);
    };

    getUserByuserName = async (req, res, next) => {
        const user = await UserModel.findOne({ username: req.params.username });
        if (!user) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Users not found"
            }
            res.send(result1);
        }

        const { Password, ...userWithoutPassword } = user;
        logger.info(req.originalUrl, { res: userWithoutPassword, type: 'res' });

        res.send(userWithoutPassword);
    };

    getCurrentUser = async (req, res, next) => {
        const { Password, ...userWithoutPassword } = req.currentUser;
        logger.info(req.originalUrl, { res: userWithoutPassword, type: 'res' });

        res.send(userWithoutPassword);
    };
    createUser = async (req, res, next) => {
        this.checkValidation(req);

        await this.hashPassword(req);
        var userJSON = {
            "FirstName": null,
            "MiddleName": null,
            "LastName": null,
            "Password": null,
            "DateOfBirth": null,
            "RoleId": null,
            "RoleName": null,
            "DateOfJoining": null,
            "EmailId": null,
            "CountryCode": null,
            "MobileNumber": null,
            "LicenseNumber": null,
            "IsVerified": null,
            "City": null,
            "State": null,
            "Country": null,
            "Address1": null,
            "Address2": null,
            "PinCode": null,
            "ReferralCode": null,
            "ProfilePicPath": null,
            "IsActive": 'N',
            "ManagerId": null,
            "SignupTypeDirect": "Y",
            "EmailToken": ""

        }
        if (req.body.ReferralCode != undefined) {

            const user = await UserModel.findOne({ agentid: req.body.ReferralCode });
            if (!user) {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "ReferralCode is invalid"
                }
               
                res.send(result1); return;
            }
            userJSON.ManagerId = user.Id;
            userJSON.ReferralCode = user.Id;
        }
        userJSON.FirstName = req.body.FirstName;
        userJSON.MiddleName = req.body.MiddleName;
        userJSON.LastName = req.body.LastName;
        userJSON.Password = req.body.Password;
        userJSON.DateOfBirth = req.body.DateOfBirth;
        userJSON.RoleId = 1;
        userJSON.RoleName = "Partner";
        userJSON.IsVerified = "N"
        userJSON.DateOfJoining = req.body.DateOfJoining;
        userJSON.EmailId = req.body.EmailId;
        userJSON.CountryCode = req.body.CountryCode;
        userJSON.MobileNumber = req.body.MobileNumber;
        
        if (req.body.LicenseNumber != undefined)
            userJSON.LicenseNumber = req.body.LicenseNumber;

        if (req.body.City != undefined)
            userJSON.City = req.body.City;
        if (req.body.State != undefined)
            userJSON.State = req.body.State;
        if (req.body.Country != undefined)
            userJSON.Country = req.body.Country;
        if (req.body.Address1 != undefined)
            userJSON.Address1 = req.body.Address1;
        if (req.body.Address2 != undefined)
            userJSON.Address2 = req.body.Address2;
        if (req.body.PinCode != undefined)
            userJSON.PinCode = req.body.PinCode;
    
        if (req.body.ProfilePicPath != undefined)
            userJSON.ProfilePicPath = req.body.ProfilePicPath;
        if (req.body.IsActive != undefined)
            userJSON.IsActive = 'N';
        if (req.body.ManagerId != undefined)
            userJSON.ManagerId = req.body.ManagerId;
        if (req.body.SignupTypeDirect != undefined)
            userJSON.SignupTypeDirect = req.body.SignupTypeDirect;
            var transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                  user: 'grandviewfinancialcorp@gmail.com',
                  pass: 'rsiuucqbwwambzcq'
                }
              });
              
              var mailOptions = {
                from: 'grandviewfinancialcorp@gmail.com',
                to: req.body.EmailId,
                subject: 'WELCOME',
                // html:'<!DOCTYPE html><html><head> <title>Email Confirmation</title></head><body> <h1>Confirm Your Email Address!</h1> <h3>Hello! '+req.body.FirstName+'</h3><p> Tap the button below to confirm your email address to get started! </p> <pre> <a href=""><button><a href="http://54.190.242.196:3000/api/v1/verify/update?Token='+req.body.MobileNumber+'">Verify Yourself</a></button></a></pre></body></html>'
                html : '<!DOCTYPE html><html><head><title>Email Confirmation</title><style>p{margin:0}@media only screen and (min-width:620px){.u-row,.u-row .u-col-100{width:600px!important}.u-row .u-col{vertical-align:top}}@media (max-width:620px){.u-row-container{max-width:100%!important;padding-left:0!important;padding-right:0!important}.u-row .u-col{min-width:320px!important;max-width:100%!important;display:block!important}.u-col,.u-row{width:100%!important}.u-col>div{margin:0 auto}}body{padding:0}table,td,tr{vertical-align:top;border-collapse:collapse}.ie-container table,.mso-container table{table-layout:fixed}*{line-height:inherit}a[x-apple-data-detectors=true]{color:inherit!important;text-decoration:none!important}table,td{color:#000}#u_body a{color:#00e;text-decoration:underline}@media (max-width:480px){#u_column_3 .v-col-padding{padding:0!important}}</style></head><body class="clean-body u_body" style="margin: 0;padding: 0;-webkit-text-size-adjust: 100%;background-color: #f9f9f9;color: #000000;"><table id="u_body" style="border-collapse: collapse;table-layout: fixed;border-spacing: 0;mso-table-lspace: 0pt;mso-table-rspace: 0pt;vertical-align: top;min-width: 320px;Margin: 0 auto;background-color: #f9f9f9;width:100%" cellpadding="0" cellspacing="0"><tbody><tr style="vertical-align: top"><td style="word-break: break-word;border-collapse: collapse !important;vertical-align: top"><div class="u-row-container" style="padding: 0px;background-color: transparent">   <div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: transparent;"><div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:10px;font-family:"Cabin",sans-serif;" align="left"></td></tr></tbody></table></div></div></div></div></div></div><div class="u-row-container" style="padding: 0px;background-color: transparent"><div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: #ffffff;">               <div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:20px;font-family:"Cabin",sans-serif;" align="left"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right: 0px;padding-left: 0px;" align="center"><img align="center" border="0" src="https://assets.unlayer.com/projects/136344/1675837558362-site-logo.png" alt="Image" title="Image" style="outline: none;text-decoration: none;-ms-interpolation-mode: bicubic;clear: both;display: inline-block !important;border: none;height: auto;float: none;width: 32%;max-width: 179.2px;" width="179.2"></td></tr></table></td></tr></tbody></table></div></div></div></div></div></div><div class="u-row-container" style="padding: 0px;background-color: transparent"><div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: #003399;"><div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div id="u_column_3" class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:40px 10px 10px;font-family:"Cabin",sans-serif;" align="left"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right: 0px;padding-left: 0px;" align="center"><img align="center" border="0" src="https://cdn.templates.unlayer.com/assets/1597218650916-xxxxc.png" alt="Image" title="Image" style="outline: none;text-decoration: none;-ms-interpolation-mode: bicubic;clear: both;display: inline-block !important;border: none;height: auto;float: none;width: 26%;max-width: 150.8px;" width="150.8"></td></tr></table></td></tr></tbody></table><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:10px;font-family:"Cabin",sans-serif;" align="left"><div style="color: #e5eaf5; line-height: 140%; text-align: center; word-wrap: break-word;"><p style="font-size: 14px;line-height: 140%;margin: 0;"><strong>T H A N K S   F O R   S I G N I N G   U P!</strong></p></div></td></tr></tbody></table><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:0px 10px 31px;font-family:Cabin",sans-serif;" align="left"><div style="color: #e5eaf5; line-height: 140%; text-align: center; word-wrap: break-word;"><p style="font-size: 14px;line-height: 140%;margin: 0;"><span style="font-size: 28px; line-height: 39.2px;"><strong><span style="line-height: 39.2px; font-size: 28px;">Verify Your E-mail Address </span></strong></span></p></div></td></tr></tbody></table></div></div></div></div></div></div><div class="u-row-container" style="padding: 0px;background-color: transparent"><div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: #ffffff;"><div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:33px 55px;font-family:"Cabin",sans-serif;" align="left"><div style="line-height: 160%; text-align: center; word-wrap: break-word;"><p style="font-size: 14px;line-height: 160%;margin: 0;"><span style="font-size: 22px; line-height: 35.2px;">Hi,</span></p><p style="font-size: 14px;line-height: 160%;margin: 0;"><span style="font-size: 18px; line-height: 28.8px;">You are almost ready to get started. Please click on the button below to verify your email address  withus! </span></p></div></td></tr></tbody></table><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:10px;font-family:"Cabin",sans-serif;" align="left"><div align="center"><a href="http://54.190.242.196:3000/api/v1/verify/update?Token=554547646dadddq6d4664qdd4qddq4d6q4dd54" target="_blank" class="v-button" style="box-sizing: border-box;display: inline-block;font-family:"Cabin",sans-serif;text-decoration: none;-webkit-text-size-adjust: none;text-align: center;color: #FFFFFF; background-color: #ff6600; border-radius: 4px;-webkit-border-radius: 4px; -moz-border-radius: 4px; width:auto; max-width:100%; overflow-wrap: break-word; word-break: break-word; word-wrap:break-word; mso-border-alt: none;font-size: 14px;"><span style="display:block;padding:14px 44px 13px;line-height:120%;"><span style="line-height: 16.8px;"><strong><span style="line-height: 16.8px;">VERIFY YOUR EMAIL</span></strong></span></span></a></div></td></tr></tbody></table><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:33px 55px 60px;font-family:"Cabin",sans-serif;" align="left"><div style="line-height: 160%; text-align: center; word-wrap: break-word;"><p style="line-height: 160%;font-size: 14px;margin: 0;"><span style="font-size: 18px; line-height: 28.8px;">Thanks Regards,</span></p><p style="line-height: 160%;font-size: 14px;margin: 0;"><span style="font-size: 18px; line-height: 28.8px;">Grandview Financial Corporation</span></p></div></td>  </tr></tbody></table></div></div></div></div></div></div> <div class="u-row-container" style="padding: 0px;background-color: transparent"><div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: #e5eaf5;"><div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:41px 55px 18px;font-family:"Cabin",sans-serif;" align="left"><div style="color: #003399; line-height: 160%; text-align: center; word-wrap: break-word;"><p style="font-size: 14px;line-height: 160%;margin: 0;"><span style="font-size: 20px; line-height: 32px;"><strong>Get in touch</strong></span></p><p style="font-size: 14px;line-height: 160%;margin: 0;"><span style="font-size: 16px; line-height: 25.6px; color: #000000;">+11 111 333 4444</span></p><p style="font-size: 14px;line-height: 160%;margin: 0;"><span style="font-size: 16px; line-height: 25.6px; color: #000000;">securemyfuture101<a rel="noopener" href="mailto:Info@Grandview.com" target="_blank">@</a>gmail.com</span></p></div></td>     </tr></tbody></table></div></div></div></div></div></div><div class="u-row-container" style="padding: 0px;background-color: transparent"><div class="u-row" style="Margin: 0 auto;min-width: 320px;max-width: 600px;overflow-wrap: break-word;word-wrap: break-word;word-break: break-word;background-color: #003399;"><div style="border-collapse: collapse;display: table;width: 100%;height: 100%;background-color: transparent;"><div class="u-col u-col-100" style="max-width: 320px;min-width: 600px;display: table-cell;vertical-align: top;"><div style="height: 100%;width: 100% !important;"><div class="v-col-padding" style="box-sizing: border-box; height: 100%; padding: 0px;border-top: 0px solid transparent;border-left: 0px solid transparent;border-right: 0px solid transparent;border-bottom: 0px solid transparent;"><table style="font-family:"Cabin",sans-serif;" role="presentation" cellpadding="0" cellspacing="0" width="100%" border="0"><tbody><tr><td style="overflow-wrap:break-word;word-break:break-word;padding:10px;font-family:"Cabin",sans-serif;" align="left"><div style="color: #fafafa; line-height: 180%; text-align: center; word-wrap: break-word;"><p style="font-size: 14px;line-height: 180%;margin: 0;"><span style="font-size: 16px; line-height: 28.8px;">Copyrights© Company All Rights Reserved</span></p></div></td></tr></tbody></table></div></div></div></div></div></div></td></tr></tbody></table></body></html>'
              };
    
              var mailAdmin = {
                from: 'grandviewfinancialcorp@gmail.com',
                to: 'priyaranjan.naxtre.com',
                subject: 'New Agent Signed up',
                // text: `Thank you for signing up`
                html: `<h2>${req.body.name} Signed With us as  agent:</h2>
                <table>
                    <tr>
                        <th>Name</th>
                        <td>${req.body.FirstName}</td>
                    </tr>
                    <tr>
                        <th>Mobile</th>
                        <td>${req.body.MobileNumber}</td>
                    </tr>
                    <tr>
                        <th>Email</th>
                        <td>${req.body.EmailId}</td>
                    </tr>
                </table>`        
              };
              
              transporter.sendMail(mailOptions, mailAdmin, function(error, info){
                if (error) {
                  console.log(error);
                } else {
                  console.log('Email sent: ' + info.response);
                }
              });
              
        const result = await UserModel.create(userJSON);
        if (result) {
            logger.info(req.originalUrl, { res: result, type: 'res' });

            res.status(201).send(result);
        } else {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Something went wrong"
            }
            logger.error(req.originalUrl, { res: result1, type: 'res' });

            res.send(result1);

        }


    };
    userTree = async (req, res, next) => {


        // do the update query and get the result
        // it can be partial edit
        if (req.params.id) {
            const result = await UserModel.getUserTree(req.params.id);
            if (result.length == 0) {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "User not found"
                }
                res.send(result1);
            }
            res.send(result);
        } else {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "User not found"
            }
            res.send(result1);
        }
    };
    updateUserbyadmin = async (req, res, next) => {
        this.checkValidation(req);

        await this.hashPassword(req);
       // req.body.RoleName = "Partner";
        const { Id, RoleId,IsVerified,IsActive, RoleName,ReferralCode,Password, ...restOfUpdates } = req.body;

        // do the update query and get the result
        // it can be partial edit
        console.log(req.params.id);
        const result = await UserModel.update(restOfUpdates, req.params.id);

        if (!result) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Some this wend wrong"
            }
            res.send(result1);
        }
            else{
                var  user = await UserModel.findOne({Id: req.params.id });
              
                const {  Password,token, ...restOfUpdates1 } = user
                var result1 = {
                    "IsSuccess": 1,
                    "ReturnMesssage": "Profile updated successfully! ",
                    "data": restOfUpdates1
                }
                res.send(result1);

            }
        

//         const { affectedRows, changedRows, info } = result;
// console.log(affectedRows, changedRows, info,result);
//         const message = !affectedRows ? 'User not found' :
//             affectedRows && changedRows ? 'User updated successfully' : 'Updated faild';

    };
    updateUser = async (req, res, next) => {
        this.checkValidation(req);

        await this.hashPassword(req);
       // req.body.RoleName = "Partner";
        const { Id, RoleId,IsVerified,IsActive, RoleName,ReferralCode,Password, ...restOfUpdates } = req.body;

        // do the update query and get the result
        // it can be partial edit
        console.log(req.params.id);
        const result = await UserModel.update(restOfUpdates, req.currentUser.Id);

        if (!result) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Some this wend wrong"
            }
            res.send(result1);
        }
            else{
                var  user = await UserModel.findOne({Id: req.params.id });
              
                const {  Password,token, ...restOfUpdates1 } = user
                var result1 = {
                    "IsSuccess": 1,
                    "ReturnMesssage": "Profile updated successfully! ",
                    "data": restOfUpdates1
                }
                res.send(result1);

            }
        

//         const { affectedRows, changedRows, info } = result;
// console.log(affectedRows, changedRows, info,result);
//         const message = !affectedRows ? 'User not found' :
//             affectedRows && changedRows ? 'User updated successfully' : 'Updated faild';

    };

    deleteUser = async (req, res, next) => {
        const result = await UserModel.delete(req.params.id);
        if (!result) {
            throw new HttpException(404, 'User not found');
        }
        res.send('User has been deleted');
    };

    userLogin = async (req, res, next) => {
        this.checkValidation(req);
        const { EmailId, Password: pass } = req.body;

        const user = await UserModel.findOne({ EmailId });

        if (!user) {
            logger.error(req.originalUrl, { res: 'Email id is not registered! Unable to login!', type: 'res' });

            throw new HttpException(401, 'Email id is not registered! Unable to login!');
        }
        const isMatch = await bcrypt.compare(pass, user.Password);

        if (!isMatch) {
            logger.error(req.originalUrl, { res: 'Incorrect password!', type: 'res' });

            throw new HttpException(401, 'Incorrect password!');
        }
        if (user.IsActive.toString() == "N") {

            logger.error(req.originalUrl, { res: 'User is inactive and not allowed to login!', type: 'res' });

            throw new HttpException(401, 'User is inactive and not allowed to login!');
        }
        // user matched!
        const { Password, ...userWithoutPassword } = user;
        const secretKey = process.env.SECRET_JWT || "";
        const token = jwt.sign({ user_id: user.Id.toString() }, secretKey, {
            expiresIn: '24h'
        });
        logger.info(req.originalUrl, { res: { ...userWithoutPassword, token }, type: 'res' });


        res.send({ ...userWithoutPassword, token });
    };
    restPassword = async (req, res, next) => {
        this.checkValidation(req);
        const { EmailId } = req.body;

        const user = await UserModel.findOne({ EmailId });
        if (!user) {

            throw new HttpException(401, 'User is not registered with us!');
        }
        var token = randtoken.generate(20);

        var sent = this.sendEmail(EmailId, token);
        if (sent != '0') {

            var data = {
                token: token
            }



            // do the update query and get the result
            // it can be partial edit
            const result = await UserModel.update(data, user.Id);

            if (!result) {
                throw new HttpException(404, 'Something went wrong');
            }

            const { affectedRows, changedRows, info } = result;

            const message = !affectedRows ? 'User not found' :
                affectedRows && changedRows ? 'Email is sent successfully' : 'Some thing went wrong';

            res.send({ message, info });
        }

    };
    updateisactive = async (req, res, next) => {
        //this.checkValidation(req);

        const { id, IsActive } = req.body;

        if (req.body.id == undefined) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Some this went wrong"
            }
            logger.error(req.originalUrl, { res: result1, type: 'res' });
            res.send(result1);
        } else {
            const user = await UserModel.findOne({ id });
            if (user == undefined) {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "User does not exsits"
                }
                logger.error(req.originalUrl, { res: result1, type: 'res' });
                res.send(result1);

            }

            if (IsActive == "Y" || IsActive == "N") {
                var data = {
                    IsActive: IsActive
                }

                const result = await UserModel.update(data, user.Id);
                logger.info(req.originalUrl, { res: result, type: 'res' });
                res.send(result);
            } else {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "IsActive should be Y or N"
                }
                logger.error(req.originalUrl, { res: result, type: 'res' });
                res.send(result1);

            }
        }


    }
    getallaudittrail = async (req, res, next) => {

        let userList = await UserModel.getallaudittrail();
        res.send(userList);
    }
    useraudittrail = async (req, res, next) => {

        if (!Object.keys(req.query).length) {
            var result = {
                "IsSuccess": 0,
                "data": "Please pass user_id in the query param"
            }
            logger.error(req.originalUrl, { res: result, type: 'res' });

        } else {

            if (req.query.user_id != undefined) {
                let userList = await UserModel.useraudittrail(req.query.user_id);

                if (userList.data) {
                    var result = {
                        "IsSuccess": 0,
                        "ReturnMesssage": "User not found!"
                    }
                    logger.error(req.originalUrl, { res: result, type: 'res' });

                    res.send(result);
                } else {
                    logger.info(req.originalUrl, { res: userList, type: 'res' });

                    res.send(userList);

                }

            } else {
                var result = {
                    "IsSuccess": 0,
                    "data": "Please pass user_id in the query param"
                }
                logger.error(req.originalUrl, { res: result, type: 'res' });

                res.send(result);
            }
        }

    };

    updateisverified = async (req, res, next) => {
        //this.checkValidation(req);

        const { id, IsVerified } = req.body;
        //const { EmailId } = req.body.EmailId;
        if (req.body.id == undefined) {
            var result1 = {
                "IsSuccess": 0,
                "ReturnMesssage": "Some this went wrong"
            }
            logger.error(req.originalUrl, { res: result1, type: 'res' });

            res.send(result1);
        } else {
            const user = await UserModel.findOne({ id });
            console.log(user);
            if (user == undefined) {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "User does not exsits"
                }
                logger.error(req.originalUrl, { res: result1, type: 'res' });

                res.send(result1);

            }
            else if (user.IsVerified == "Y") {
                var result1 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "User license is already verified"
                }
                logger.error(req.originalUrl, { res: result1, type: 'res' });

                res.send(result1);

            }
            else {
                if ((IsVerified == "Y" || IsVerified == "N") && user.IsVerified == "N") {
                    var data = {
                        IsVerified: IsVerified
                    }


                    const result = await UserModel.update(data, user.Id);
                    logger.info(req.originalUrl, { res: result, type: 'res' });
                    console.log(result.IsSuccess)
                    // var p = JSON.parse(result)
                    var p = result.IsSuccess;
                    if (IsVerified == "Y" && p == 1) {
                        console.log("asdasd")
                        const result1 = await UserModel.updateLicenceCount(user.Id);
                        console.log(result1)
                        logger.info(req.originalUrl, { res: result1, type: 'res' });

                    }
                    res.send(result);
                } else {
                    var result1 = {
                        "IsSuccess": 0,
                        "ReturnMesssage": "IsVerified should be Y or N"
                    }
                    logger.error(req.originalUrl, { res: result1, type: 'res' });

                    res.send(result1);

                }
            }
        }


    }

    updatePassword = async (req, res, next) => {
        this.checkValidation(req);
        await this.hashPassword(req);
        const { token, Password } = req.body;
        
        const secretKey = process.env.SECRET_JWT || "";
        // Verify Token
        var decoded ;
        try{
        decoded=jwt.verify(token, secretKey);
        }catch{
            logger.error(req.originalUrl, { res: 'Invalid Token!', type: 'res' });

            throw new HttpException(401, 'Invalid Token!');
        }
        
        const user = await UserModel.findOne({ id: decoded.user_id});
        const user1 = await UserModel.findOne({ emailid: req.body.EmailId});
        if ( !user1 ) {
            logger.error(req.originalUrl, { res: 'User id not found with the emaild address!', type: 'res' });

            throw new HttpException(401, 'User id not found with the emaild address!');
        }
        if (!user && (user.Id =! user1.Id) ) {
            logger.error(req.originalUrl, { res: 'Token does not match with user!', type: 'res' });

            throw new HttpException(401, 'Token does not match with user!');
        }
        //ar token = randtoken.generate(20);




        // do the update query and get the result
        // it can be partial edit
        var data = {
            Password: Password
        }
        const result = await UserModel.update(data, user.Id);
        logger.info(req.originalUrl, { res: result, type: 'res' });

        res.send(result);

    };
    checkValidation = (req) => {
        const errors = validationResult(req)
        if (!errors.isEmpty()) {
            throw new HttpException(400, 'Validation faild', errors);
        }
    }

    // hash password if it exists
    hashPassword = async (req) => {
        if (req.body.Password) {
            req.body.Password = await bcrypt.hash(req.body.Password, 8);
            //console.log(req );
        }
    }
    sendEmail(email, token) {

        var email = email;
        var token = token;
        console.log(":in send me")
        var mail = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: 'rajatsharma2122@gmail.com', // Your email id
                pass: 'npbdocmpngiabgxk' // Your password
            }
        });

        var mailOptions = {
            from: 'rajatsharma2122@gmail.com',
            to: email,
            subject: 'Reset Password Link ',
            html: '<p>You requested for reset password, kindly use this <a href="http://localhost:3000/reset-password?token=' + token + '">link</a> to reset your password</p>'

        };

        mail.sendMail(mailOptions, function (error, info) {
            if (error) {
                console.log(1)
            } else {
                console.log(0)
            }
        });
    }

}



/******************************************************************************
 *                               Export
 ******************************************************************************/
module.exports = new UserController;
// module.exports = multer({
//     storage: multerStorage,
//     fileFilter: multerFilter
//   });