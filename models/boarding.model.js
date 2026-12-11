const mysql = require("mysql");
const { queryPromise } = require("../utils/helper/queryExec");
const nodemailer = require("nodemailer");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

const connection = require("../config/connection");

// Get all dog boarding bookings
const getAllDogBoardings = async (req, res) => {
  try {
    const query = "SELECT * FROM user_dog_boarding WHERE isDeleted = 0";
    const results = await queryPromise(query);
    res.json(results);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching dog boarding records" });
  }
};

// Get dog boarding by ID
const getDogBoardingById = async (req, res) => {
  const id = req.params.id;

  try {
    const query =
      "SELECT * FROM user_dog_boarding WHERE id = ? AND isDeleted = 0";
    const result = await queryPromise(query, [id]);

    if (result.length === 0) {
      return res.status(404).json({ message: "Dog boarding record not found" });
    }
    res.json(result[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching dog boarding record" });
  }
};

// Insert a new dog boarding record
// const insertDogBoarding = async (req, res) => {
//   const bookingData = req.body;

//   const query = `INSERT INTO user_dog_boarding SET ?`;

//   try {
//     await queryPromise(query, bookingData);
//     res.json({ message: "Dog boarding record inserted successfully" });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: "Error inserting dog boarding record" });
//   }
// };

const insertDogBoarding = async (req, res) => {
  const bookingData = req.body;

  const { pdf_url, ...dbData } = bookingData;

  const query = `INSERT INTO user_dog_boarding SET ?`;

  try {
    await queryPromise(query, dbData);

    const recipientEmail = dbData.user_email;

    if (!pdf_url || !recipientEmail) {
      return res
        .status(400)
        .json({ message: "PDF URL and user email are required" });
    }

    const response = await axios.get(pdf_url, { responseType: "arraybuffer" });
    const pdfBuffer = Buffer.from(response.data, "binary");
    const tempFilePath = path.join(__dirname, "temp.pdf");

    fs.writeFileSync(tempFilePath, pdfBuffer);

    const mailOptions = {
      from: "Dogwalker agency <nehas.naxtre@gmail.com>",
      // to: recipientEmail,
      to: `${recipientEmail}, Ashley.bayoumy@hotmail.co.uk, info@premierdogwalkers.com`,
      subject: "Here is your PDF",
      text: "Please find the attached PDF for your booking.",
      attachments: [
        {
          filename: "document.pdf",
          path: tempFilePath,
        },
      ],
    };

    await transporter.sendMail(mailOptions);

    fs.unlinkSync(tempFilePath);

    res.json({
      message:
        "Dog boarding record inserted successfully, email sent with PDF attachment",
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({
        message: "Error inserting dog boarding record or sending email",
        error: error.message,
      });
  }
};

// Update a dog boarding record by ID
const updateDogBoarding = async (req, res) => {
  const id = req.params.id;
  const bookingData = req.body;

  const query = "UPDATE user_dog_boarding SET ? WHERE id = ?";

  try {
    const result = await queryPromise(query, [bookingData, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Dog boarding record not found" });
    }

    res.json({ message: "Dog boarding record updated successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error updating dog boarding record" });
  }
};

// Delete a dog boarding record by ID
const deleteDogBoarding = async (req, res) => {
  const id = req.params.id;

  const query = "UPDATE user_dog_boarding SET isDeleted = 1 WHERE id = ?";

  try {
    const result = await queryPromise(query, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Dog boarding record not found" });
    }

    res.json({ message: "Dog boarding record deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error deleting dog boarding record" });
  }
};

transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "nehas.naxtre@gmail.com",
    pass: "qdggmaojodenmfmk",
  },
});

const send_pdf = async (req, res) => {
  const { pdfUrl, recipientEmail } = req.body;

  if (!pdfUrl || !recipientEmail) {
    return res
      .status(400)
      .json({ message: "PDF URL and recipient email are required" });
  }

  try {
    const response = await axios.get(pdfUrl, { responseType: "arraybuffer" });
    const pdfBuffer = Buffer.from(response.data, "binary");
    const tempFilePath = path.join(__dirname, "temp.pdf");

    fs.writeFileSync(tempFilePath, pdfBuffer);

    const mailOptions = {
      from: "Dogwalker agency <nehas.naxtre@gmail.com>",
      to: `${recipientEmail}, Ashley.bayoumy@hotmail.co.uk, info@premierdogwalkers.com`,
      subject: "Here is your PDF",
      text: "Please find the attached PDF.",
      attachments: [
        {
          filename: "document.pdf",
          path: tempFilePath,
        },
      ],
    };

    await transporter.sendMail(mailOptions);

    // Step 4: Clean up - Delete the temporary PDF file
    fs.unlinkSync(tempFilePath);

    return res
      .status(200)
      .json({ message: "Email sent successfully with PDF attachment" });
  } catch (error) {
    console.error("Error:", error);
    return res
      .status(500)
      .json({ message: "Failed to send the email", error: error.message });
  }
};

module.exports = {
  getAllDogBoardings,
  getDogBoardingById,
  insertDogBoarding,
  updateDogBoarding,
  deleteDogBoarding,
  send_pdf,
};
