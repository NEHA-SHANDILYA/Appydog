const axios = require("axios");
const { queryPromise } = require("./queryExec");
// const {successResponse, errorResponse} = require("../../utils/helper/common.response")


const sendGlobalNotification = async (registrationIds, notificationPayload,  ownerId,
  walker_id,
  bookingId,
  type) => {
  try {
    // console.log("notificationPayload",notificationPayload)
    const fcmServerKey = 'AAAA-JAl-Ds:APA91bExmmAHLg-cTGTSSI-4RDsRu01YNuDBA3Usa3-kdHv4PRNfz16yjhvqjxiy2LJg0fFwyrdXuCM6YnQCMwKFpdagLKC_IFL_E-iErGUXXKXs_pQZlKhx4yiHkawjoGGbCvMh0Isr';
    const fcmEndpoint = 'https://fcm.googleapis.com/fcm/send';

    const axiosConfig = {
      headers: {
        'Authorization': `Bearer ${fcmServerKey}`,
        'Content-Type': 'application/json'
      }
    };

    const payload = {
      registration_ids: registrationIds,
      ...notificationPayload
    };

    const response = await axios.post(fcmEndpoint, payload, axiosConfig);


    
    if (response.status === 200) {
      const createdOn = new Date();

      const query = `INSERT INTO notificationapi (userid, walkerid, ownerid, bookingid, type, title, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

      const values = [
        type === "owner" ? parseInt(ownerId) : parseInt(walker_id),
        parseInt(walker_id),
        parseInt(ownerId),
        bookingId,
        type === "owner" ? "owner" : "walker",
        notificationPayload?.notification?.title,
        notificationPayload?.notification?.body,
        createdOn,
        
      ];
     const result = await queryPromise(query, values)

      console.log('Notification Sent Successfully');
    } else {
      throw new Error(`Failed to send Notification`);
    }
  } catch (error) {
    console.log(error)
    console.error('An error occurred:', error.message);
  }
};

// const notificationHelper = function (
//   notificationPayload,
//   registrationIds,
  // ownerId,
  // walker_id,
  // bookingId,
  // type
// ) {
//   // console.log("notificationPayload", notificationPayload);
//   return new Promise((resolve, reject) => {
//     try {
//       const message = {
//         registration_ids: registrationIds,
//         notification: notificationPayload,
//         data: {
//           url: "http://dapperappapps.co.uk/dogwalker/public/assets/image/logo.png",
//           dl: "",
//         },
//       };
//       // console.log("message", message);
//       const serverKey = process.env.FCM_TOKEN;
//       const headers = {
//         "Content-Type": "application/json",
//         Authorization: `Bearer ${serverKey}`,
//       };

//       const fcmEndpoint = process.env.FCM_ENDPOINT;

//       axios
//         .post(fcmEndpoint, message, { headers })
//         .then((response) => {
//           if (response.status === 200) {
            // const createdOn = new Date();

            // const query = `INSERT INTO notificationapi (userid, walkerid, ownerid, bookingid, type, title, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

            // const values = [
            //   type === "owner" ? parseInt(ownerId) : parseInt(walker_id),
            //   parseInt(walker_id),
            //   parseInt(ownerId),
            //   bookingId,
            //   type === "owner" ? "owner" : "walker",
            //   message?.notification?.title,
            //   message?.notification?.body,
            //   createdOn,
              
            // ];
//             // console.log("values", values);
//             queryPromise(query, values)
//               .then(() => {
//                 const successResponse = {
//                   success: true,
//                   message: `Notification sent successfully`,
//                 };
//                 resolve(successResponse);
//               })
//               .catch((error) => {
//                 console.error("Error executing query:", error.message);
//                 const errorResponse = {
//                   success: false,
//                   message: `Error executing query: ${error.message}`,
//                 };
//                 reject(errorResponse);
//               });
//           }
//         })
//         .catch((error) => {
//           console.error("Error sending message:", error.message);
//           const errorResponse = {
//             success: false,
//             message: `Error sending notification: ${error.message}`,
//           };
//           reject(errorResponse);
//         });
//     } catch (error) {
//       console.error("Error in try block:", error.message);
//       const errorResponse = {
//         success: false,
//         message: `Error in try block: ${error.message}`,
//       };
//       reject(errorResponse);
//     }
//   });
// };





const notificationHelper = async (req, res) => {
  try {
    const notificationData = req.body;

const registrationIds = notificationData.device_token;
// console.log(registrationIds);
const notificationPayload = {
  "notification": {
    "title": notificationData.notification_title,
    "body": notificationData.notification_message,
    "mutable_content": true,
    "sound": "Tri-tone",
    "image": notificationData.notification_image
  },
  "data": {
    "url": notificationData.notification_image,
    "dl": ""
  }
};
 

sendGlobalNotification(registrationIds, notificationPayload);


// to-do notification add function call
    // successResponse(res, { message: 'Notification added successfully' }, 200);
    res.json({successResponse: true, message: 'Notification added successfully'});
  } catch (error) {
    console.error(error);
    // errorResponse(res, 'Notification Failed to sent', 500);
    res.json({error: false, message: 'Notification failed .'});
  }
};







// const notificationHelper = async (req, res) => {
//   try {
//     const notificationData = req.body;

// const registrationIds = notificationData.device_token;
// // console.log(registrationIds);
// const notificationPayload = {
//   "notification": {
//     "title": notificationData.notification_title,
//     "body": notificationData.notification_message,
//     "mutable_content": true,
//     "sound": "Tri-tone",
//     "image": notificationData.notification_image
//   },
//   "data": {
//     "url": notificationData.notification_image,
//     "dl": ""
//   }
// };

// sendGlobalNotification(registrationIds, notificationPayload);


// // to-do notification add function call
//     // successResponse(res, { message: 'Notification added successfully' }, 200);
//     res.json({successResponse: true, message: 'Notification added successfully'});
//   } catch (error) {
//     console.error(error);
//     // errorResponse(res, 'Notification Failed to sent', 500);
//     res.json({error: false, message: 'Notification failed .'});
//   }
// };
module.exports = { notificationHelper, sendGlobalNotification };






