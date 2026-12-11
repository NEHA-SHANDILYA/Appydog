// const UserModel = require('../models/user.model');
var nodemailer = require('nodemailer');
const HttpException = require('../utils/HttpException.utils');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const randtoken = require('rand-token');
var nodemailer = require('nodemailer');
dotenv.config();
const logger = require('../logger');


class EmailController {
    emailUser = async (req, res, next) => {

        var userJSON = {
            "From": null,
            "To": null,
            "Subject": null,
            "Message": null
        }
        userJSON.From = req.body.From;
        userJSON.To = req.body.To;
        userJSON.Subject = req.body.Subject;
        userJSON.Message = req.body.Message;
        var transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: 'grandviewfinancialcorp@gmail.com',
                pass: 'rsiuucqbwwambzcq'
            }
        });

        var mailOptions = {
            from: req.body.From,
            to: req.body.To,
            subject: req.body.Subject,
            text: req.body.Message
            //     html: `<div>
            //     Dear ${req.body.FirstName}
            //     <p>Welcome to GrandviewFinancialCorporation.</p>
            //     </br>
            //     <p>We will soon reach out to you to understand your requirements in detail. In the meantime, if you wish to
            //         share any additional details regarding your requirements, please feel free to share those on this trail and
            //         we will pick the conversation from there.</p>
            //     </br>
            //     <p>Thanks
            //         <br>
            //         <b>GrandView</b>   | Financial
            //         <br>
            //     <p>T: xxxxxxxx    M: +91 xxxxxxxx |  xxxxxxxx</p>
            //     <p>W: <a href="//portal.grandviewfinancialcorp.com">GrandView</a>  E: <a
            //             href="mailto:">securemyfuture101@gmail.com</a>  S: Grandview</p>
            // </div>`        
        };

        // var mailAdmin = {
        //     from: 'grandviewfinancialcorp@gmail.com',
        //     to: 'priyaranjan.naxtre.com',
        //     subject: 'New Agent Signed up',
        //     // text: `Thank you for signing up`
        //     html: `<h2>${req.body.name} Signed With us as  agent:</h2>
        //     <table>
        //         <tr>
        //             <th>Name</th>
        //             <td>${req.body.FirstName}</td>
        //         </tr>
        //         <tr>
        //             <th>Mobile</th>
        //             <td>${req.body.MobileNumber}</td>
        //         </tr>
        //         <tr>
        //             <th>Email</th>
        //             <td>${req.body.EmailId}</td>
        //         </tr>
        //     </table>`
        // };

        transporter.sendMail(mailOptions, function (error, info) {
            if (error) {
                var result2 = {
                    "IsSuccess": 0,
                    "ReturnMesssage": "Failed to sent email"
                }

                res.status(201).send(result2);
            } else {
                // console.log('Email sent: ' + info.response);
                var result1 = {
                    "IsSuccess": 1,
                    "ReturnMesssage": "Email sent"
                }

                res.status(200).send(result1);
            }
        });

    };
}

module.exports = new EmailController;