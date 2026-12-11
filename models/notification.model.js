const mysql = require("mysql");
const nodemailer = require("nodemailer");

const connection = require("../config/connection");
const { log } = require("winston");
const axios = require("axios");
const { queryPromise } = require("../utils/helper/queryExec");

transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "nehas.naxtre@gmail.com",
    pass: "qdggmaojodenmfmk",
  },
});




// const fireNotification = async (req, res, error) => {
//   try {
//     const registrationIDs = req.body.reg_ids;
//     const title = req.body.title;
//     const body = req.body.body;
//     const image = req.body.image;
//     const sound = req.body.sound;
//     const mutable_content = req.body.mutable_content;
//     const data = req.body.data;

//     const type = req.body.type;
//     const uniqueId = req.body.uniqueId;

//     const message = {
//       registration_ids: registrationIDs,
//       notification: {
//         title,
//         body,
//         image,
//         sound,
//         mutable_content,
//       },
//       data,
//     };

//     const serverKey = process.env.FCM_TOKEN;
//     const headers = {
//       "Content-Type": "application/json",
//       Authorization: `Bearer ${serverKey}`,
//     };

//     const fcmEndpoint = process.env.FCM_ENDPOINT;

//     const response = await axios.post(fcmEndpoint, message, { headers });
//     if (response.status === 200) {
//       const createdOn = new Date();
//       const unixTimestamp = Math.floor(createdOn.getTime() / 1000);

//       const query =
//         type == "edit"
//           ? `UPDATE notification_master
//              SET title = ?, message = ?, image = ?, updated_at = ?
//              WHERE uniqueId = ?`
//           : `INSERT INTO notification_master (title, message, image, createdOn, created_at)
//              VALUES (?, ?, ?, ?, ?)`;

//       const values =
//         type == "edit"
//           ? [
//               message?.notification?.title,
//               message?.notification?.body,
//               message?.notification?.image,
//               createdOn,
//               uniqueId,
//             ]
//           : [
//               message?.notification?.title,
//               message?.notification?.body,
//               message?.notification?.image,
//               unixTimestamp,
//               createdOn,
//             ];

//       const result = await queryPromise(query, values);
//       const insertedData =
//         type != "edit"
//           ? await queryPromise(
//               "SELECT * FROM notification_master WHERE uniqueId = ?",
//               [result.insertId]
//             )
//           : null;

//       if (type != "edit") {
//         const adminId = insertedData[0].uniqueId;
//         const notificationApiQuery = `INSERT INTO notificationapi (admin_notificationID, title, content)
//                                        VALUES (?, ?, ?)`;
//         const notificationApiValues = [
//           adminId,
//           insertedData[0].title,
//           insertedData[0].message,
//         ];
//         await queryPromise(notificationApiQuery, notificationApiValues);
//       }
//     }
//     res.status(200).json({
//       success: true,
//       message: `Notification ${type == "edit" ? "updated" : "sent"} successfully`,
//     });
//   } catch (error) {
//     console.error("Error sending message:", error.message);

//     res.status(500).json({
//       success: false,
//       message: `Error sending notification: Required User`,
//     });
//   }
// };


const fireNotification = async (req, res) => {
  try {
    
    const { type, uniqueId, registration_ids, notification, data } = req.body;

   
    const message = {
      registration_ids,
      notification: {
        title: notification.title,
        body: notification.body,
        image: notification.image, 
        sound: notification.sound,
        mutable_content: notification.mutable_content,
      },
      data, 
    };

   
    const serverKey = process.env.FCM_TOKEN;
    const fcmEndpoint = process.env.FCM_ENDPOINT;

  
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${serverKey}`,
    };


    const response = await axios.post(fcmEndpoint, message, { headers });

    if (response.status === 200) {
    
      const createdOn = new Date();
      const unixTimestamp = Math.floor(createdOn.getTime() / 1000);

  
      const query = type === "edit"
        ? `UPDATE notification_master
           SET title = ?, message = ?, image = ?, updated_at = ?
           WHERE uniqueId = ?`
        : `INSERT INTO notification_master (title, message, image, createdOn, created_at)
           VALUES (?, ?, ?, ?, ?)`;

      const values = type === "edit"
        ? [notification.title, notification.body, notification.image, createdOn, uniqueId]
        : [notification.title, notification.body, notification.image, unixTimestamp, createdOn];

      const result = await queryPromise(query, values);
      const insertedData =
        type != "edit"
          ? await queryPromise(
              "SELECT * FROM notification_master WHERE uniqueId = ?",
              [result.insertId]
            )
          : null;

      if (type != "edit") {
        const adminId = insertedData[0].uniqueId;
        const notificationApiQuery = `INSERT INTO notificationapi (admin_notificationID, title, content)
                                       VALUES (?, ?, ?)`;
        const notificationApiValues = [
          adminId,
          insertedData[0].title,
          insertedData[0].message,
        ];
        await queryPromise(notificationApiQuery, notificationApiValues);
      }
    }
    res.status(200).json({
      success: true,
      message: `Notification ${type == "edit" ? "updated" : "sent"} successfully`,
    });
  } catch (error) {
    console.error("Error sending message:", error.message);

    res.status(500).json({
      success: false,
      message: `Error sending notification: Required User`,
    });
  }
};

const mail = (req, res, next) => {
  try {
  const { from, to, subject, text } = req.body;
  const currentDate = new Date();
  const formattedDate = currentDate.toISOString();

  const message = {
    from: from,
    to: to,
    subject: subject,
    text: text,
  };

  transporter.sendMail(message, (error, info) => {
    if (error) {
      console.error(error);
      return res.status(500).send("Error sending email");
    }

    console.log("Email sent:", info.response);

    const sql =
      "INSERT INTO mail_check (sender, receiver, created_date, subject) VALUES (?, ?, ?, ?)";
    const values = [from, to, formattedDate, subject];

    connection.query(sql, values, (error, results) => {
      if (error) {
        console.error("Error inserting data:", error);
        return res
          .status(500)
          .json({ message: "Error inserting data into the database" });
      }

      console.log("Data inserted successfully");
      res.json({ message: "Email sent successfully" });
    });
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

const UserNotification = (req, res) => {
  try {
  connection.query(
    "SELECT uniqueId as ID, title, message,image FROM notification_master;",
    (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results);
      }
    }
  );
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// title dropdown
const titleDrp = (req, res) => {
  try {
  connection.query(
    "select uniqueId,title,message,image from notification_master group by title",
    (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results);
      }
    }
  );
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// by id 
const titleDrpByid = (req, res) => {
  try {
    const id = req.params.id;
  connection.query(
    `select uniqueId,title,message,image from notification_master where uniqueId = ${id} group by title`,
    (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json(results);
      }
    }
  );
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};
// delete
const deleteNotification = (req, res) => {
  try{
  const {id} = req.params
  connection.query(
    `delete from notification_master where uniqueId in (${id})`,
    (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json({message: "Notification deleted successfully"});
      }
    }
  );
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// ADMIN notification
const AdminNotification = (req, res) => {
  try {
    const page = req.query.page || 1;
    const itemsPerPage = req.query.itemsPerPage || 10;

    const offset = (page - 1) * itemsPerPage;

    connection.query(
      `SELECT owner_walker_mapping.otherwalker_assign,admin_notification.uniqueId, admin_notification.assigned, admin_notification.bookingid, admin_notification.title,
      CONCAT(booking_details.bookingDay, ',', booking_details.bookingDate, ',', booking_details.serviceName) AS Booking_Details,
      booking_master.bookingType as BookingType,
      CONCAT(admin_notification.title, '\n', admin_notification.message) AS message
    FROM admin_notification
    INNER JOIN booking_details ON booking_details.bookingId = admin_notification.bookingid
    INNER JOIN booking_master ON booking_master.bookingId = admin_notification.bookingid
    LEFT JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = admin_notification.bookingid
    WHERE admin_notification.isDeleted = 0 group by admin_notification.uniqueId
      LIMIT ?, ?`,
      [offset, parseInt(itemsPerPage, 10)], // Ensure itemsPerPage is treated as a number
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          res.json(results);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};


// delete
const deleteNotifiAdmin = (req, res) => {
  try{
  const {id} = req.params
  connection.query(
    `update admin_notification set isDeleted = 1 where uniqueId = ${id}`,
    (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching users" });
      } else {
        res.json({message: "Notification deleted successfully"});
      }
    }
  );
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};



module.exports = {
  mail,
  fireNotification,
  UserNotification,
  titleDrp,
  titleDrpByid,
  deleteNotification,
  AdminNotification,
  deleteNotifiAdmin
};
