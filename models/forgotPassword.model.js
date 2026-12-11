const mysql = require("mysql");
const connection = require("../config/connection");
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");
const { queryPromise } = require("../utils/helper/queryExec");

function generateResetToken() {
  return crypto.randomBytes(20).toString("hex");
}


function sendResetEmail(email, token, userName) {
  const resetLink = `http://localhost:3000/dogwalker/public/user/reset/${token}`;

  const emailTemplate = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Password Reset</title>
        </head>
        <body>
        <img src="https://dogwalker.naxtre.com/static/media/appydog.3ab2ee0847d07d36a31b.png" alt="AppyDog Logo" style="max-width: 10%;">
            <p>Hi ${userName},</p>
            
            <p>We heard that you lost your password. Sorry about that!</p>
            <p>But don't worry! You can use the following link to reset your password:</p>
    
            <a href=" https://dgserver.naxtre.com/dogwalker/public/api/reset/${token}">
            https://dgserver.naxtre.com/dogwalker/public/user/reset/${token}
          
            </a>
            <p>Warm Regards,</p>
            <p>The AppyDog Team</p>
    
            <p>Note: This is a system-generated email. Please don't reply to this email.</p>
    
            <p>Thank you!</p>
        </body>
        </html>
      `;

  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "nehas.naxtre@gmail.com",
      pass: "qdggmaojodenmfmk",
    },
  });

  const mailOptions = {
    from: 'Dogwalker agency <nehas.naxtre@gmail.com>',
    // to: email,
    to: `${email}, Ashley.bayoumy@hotmail.co.uk, info@premierdogwalkers.com`,
    subject: "Password reset Link",
    html: emailTemplate,
  };

  transporter.sendMail(mailOptions, (error, info) => {
    if (error) {
      return console.log(error);
    }
    // console.log("Email sent: " + info.response);
  });
}

// Step 3: Handle password reset requests
const forgot_password = async (req, res) => {
  const { email } = req.body;

  // Find user by email
  const query = `select * from users where email = ?`;
  const val = [email];
  const user = await queryPromise(query, val);

  if (user.length === 0) {
    return res.status(200).json({
      code: 401,
      code_status: 202,
      success: false,
      message: "Email does not exist",
      error: "Email does not exist",
    });
  }

  const resetToken = generateResetToken();
  user.resetToken = resetToken;
  const expiry = Date.now() + 86400000;
  // console.log(expiry)

  const created_on = new Date();

  try {
    const query1 = `insert into user_verifications (userId, token, expiredOn, created_on) values (?,?,?,?)`;
    const val1 = [user[0].id, resetToken, expiry, created_on];
    const user1 = await queryPromise(query1, val1);

    sendResetEmail(email, resetToken, user[0].name);

    return res.status(200).json({
      code: 200,
      code_status: 200,
      success: true,
      message: "A reset email has been sent! Please check your email.",
      error: "A reset email has been sent! Please check your email.",
    });
  } catch (error) {
    console.error("Error sending reset email:", error);
    return res.status(500).json({
      code: 500,
      code_status: 203,
      success: false,
      message: "Failed to send password reset email, please try again.",
      error: "Failed to send password reset email, please try again.",
    });
  }
};



const reset_password = async (req, res) => {

  const password = req.query.txtPassword;
  const txtCnfPassword = req.query.txtCnfPassword;
  const userId = req.query.hdUserId;
  const verificationCode = req.query.verification_code;

  const currTime = Date.now();

  // console.log(currTime)

  try {
    const query1 = `SELECT * FROM user_verifications WHERE token = ? AND userId = ?`;
    const val1 = [verificationCode, userId];
    const check = await queryPromise(query1, val1);

    if (check.length === 0) {
      return res.render("app-web/invalid_token", {
        message: "Invalid Verification Key",
        status: 0,
      });
    }

    const expiredOn = check[0].expiredOn || 0;
    const diff = expiredOn - currTime;
    if (diff < 0) {
      return res.render("app-web/reset-page", {
        isShow: false,
        message: "Validation Key is expired.",
      });
    } else if (diff >= 0) {
      const hashedPassword = await bcrypt.hash(password, 10);
      const userUpdateQuery = `UPDATE users SET password = ? WHERE id = ?`;
      const userUpdateVal = [hashedPassword, userId];
      const userUpdateRes = await queryPromise(userUpdateQuery, userUpdateVal);

      if (userUpdateRes.affectedRows > 0) {
        await queryPromise("DELETE FROM user_verifications WHERE token = ?", [
          verificationCode,
        ]);
        return res.render("app-web/show-message", {
          message: "Password reset successfully",
          status: 1,
        });
      } else {
        return res.render("app-web/show-message", {
          message: "Some Issue in Password reset",
          status: 0,
        });
      }
    }
  } catch (error) {
    console.error(error);
    return res.status(500).send("Internal Server Error");
  }
};


const resetPage = async (req, res, token) => {
  const query1 = `SELECT userId FROM user_verifications WHERE token = ?`;
  const val1 = [token];
  const check = await queryPromise(query1, val1);

  const dynamicValues = {
    newPassword: "",
    confirmPassword: "",
    userId: check[0]?.userId,
    verificationCode: token,
  };
  res.render("app-web/reset_page", dynamicValues);
};

const resetToken = async (req, res) => {
  const token = req.params.token;
  await resetPage(req, res, token);
};





module.exports = {
  resetPage,
  forgot_password,
  reset_password,
  resetToken,
};
