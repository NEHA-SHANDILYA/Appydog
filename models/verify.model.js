const query = require('../db/db-connection');


const verifyEmails = async (params) => {
    try {
        const sql = `UPDATE user SET IsActive = 'Y' WHERE randomNum= '${params.email}'`;
        return await query(sql);
    } catch (error) {
        throw error
    }
}




module.exports = {

    verifyEmails

}

// const create_booking = async (req, res) => {
//   try {
//     const {
//       bookingType,
//       bookingValue,
//       bookingDetails,
//       bookingDay,
//       bookingEndDate,
//       reoccuringStartDate,
//       isEveryWeek,
//       bookingStartDate,
//       walkers,
//     } = req.body;

//     const formatDate = (dateString) => {
//       const [day, month, year] = dateString.split("-");
//       return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
//     };

//     // Convert date strings to YYYY-MM-DD format
//     const formattedBookingStartDate = formatDate(bookingStartDate);
//     const formattedBookingEndDate = formatDate(bookingEndDate);
//     const formattedBookingDetails = bookingDetails?.map((item) => ({
//       ...item,
//       bookingDate: formatDate(item.bookingDate),
//     }));
//     const resToken = await tokenChecker(req.headers.authorization);
//     const tokens = req.headers.authorization?.split(" ")[1];

//     if (!resToken) {
//       return res.status(401).json({
//         code: 401,
//         code_status: 401,
//         status: false,
//         message: "Unauthorized: Missing bearer token",
//       });
//     }

//     const query = "SELECT id FROM users WHERE api_token = ?";
//     const values = [tokens];
//     const resID = await queryPromise(query, values);

//     if (resID?.length > 0) {
//       const { id } = resID[0];

//       //  check if user has already booking on that day
//       const ExistingData = bookingDetails?.map(async (item) => {
//         const bookingExist = `select * from booking_details where userId = ? and bookingDay = ?`;
//         const valueExist = [id, item.bookingDay];
//         const response = await queryPromise(bookingExist, valueExist);
//         return response[0];
//       });
//       const checkRes = await Promise.all(ExistingData);
//       const unavailableDay = bookingDetails?.filter(
//         (_, index) => checkRes[index] !== undefined
//       );

//       const availableDay = bookingDetails?.filter(
//         (_, index) => checkRes[index] === undefined
//       );
//       // console.log("unavailableDay", unavailableDay);

//       // console.log("availableDay", availableDay);

//       if (unavailableDay?.length === 0) {
//         const modifiedCreatedOn = new Date();
//         const unixTimestamp = Math.floor(modifiedCreatedOn.getTime() / 1000);
//         const modifiedDgBookingId = "dg" + unixTimestamp?.toString();

//         // master_booking
//         const query1 = ` INSERT INTO booking_master (
//             dgBookingId,
//             userId,
//             bookingType,
//             bookingValue,
//             isEveryWeek,
//             bookingStartDate,
//             bookingEndDate,
//             status,
//             createdOn
//           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?,?)`;

//         const values = [
//           modifiedDgBookingId,
//           id,
//           bookingType,
//           bookingValue,
//           isEveryWeek,
//           formattedBookingStartDate,
//           formattedBookingEndDate,
//           1,
//           unixTimestamp,
//         ];
//         const result1 = await queryPromise(query1, values);
//         if (result1?.insertId > 0) {
//           const { insertId } = result1;

//           const bookingDays = createBookingHelper(
//             bookingType,
//             availableDay?.length > 0 ? availableDay : bookingDetails,
//             insertId,
//             id,
//             unixTimestamp
//           );

//           // booking_payment
//           const query4 = `
//           insert into booking_payments (bookingId,userId,amount,bookingStartDate,bookingEndDate,createdOn)
//   VALUES (?, ?, ?, ? ,?, ?)`;

//           const values4 = [
//             insertId,
//             id,
//             bookingValue,
//             formattedBookingStartDate,
//             formattedBookingEndDate,
//             unixTimestamp,
//           ];
//           const results4 = await queryPromise(query4, values4);

//           // owner walker mapping
//           const createdDate = new Date();
//           const query3 = `
//         INSERT INTO owner_walker_mapping (
//           ownerId, walkerId, bookingId, status, created_at
//        ) VALUES (?, ?, ?, ? ,?)`;

//           const values3 = [id, walkers?.join(","), insertId, 1, createdDate];
//           const results3 = await queryPromise(query3, values3);

//           // booking_details
//           const detailsQuery = bookingDays?.flat()?.map(async (item) => {
//             const query2 = `INSERT INTO booking_details (
//                   bookingId,
//                   userId,
//                   serviceId,
//                   serviceName,
//                   rate,
//                   numOfDogs,
//                   subTotal,
//                   bookingDate,
//                   bookingDay,
//                   pickup,
//                   dropOff,
//                   dogsid,
//                   createdOn
//                   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,?,?)`;

//             const value2 = [
//               insertId,
//               id,
//               item.serviceId,
//               item.serviceName,
//               item.rate,
//               item.numOfDogs,
//               item.subTotal,
//               item.bookingDate,
//               item.bookingDay,
//               item.pickup,
//               item.dropOff,
//               Array.isArray(item.dogsid) ? item.dogsid?.join(",") : item.dogsid,
//               unixTimestamp,
//             ];

//             await queryPromise(query2, value2);
//           });
//           const bookingRes = await Promise.all(detailsQuery);

//           if (bookingRes?.length > 0) {
//             const walkerCheckQuery = `select deviceToken,userType from users where id = ?`;

//             const ownerCheckQuery = `select id,deviceToken,userType from users where api_token = ?`;

//             const walkerValues = [walkers[0]];

//             const ownerValues = [tokens];

//             const walkerRes = await queryPromise(
//               walkerCheckQuery,
//               walkerValues
//             );
//             // console.log("walkerRes>>>", walkerRes);
//             const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
//             // console.log("ownerRes>>>", ownerRes);
//             if (ownerRes?.length > 0 && walkerRes?.length > 0) {
//               const walkerPaylod = {
//                 title: "New Booking Invitation.",
//                 body: `You have been invited for a new booking. Please check the details & confirm. (${bookingDays
//                   ?.flat()
//                   ?.map((item) => item?.bookingDate)
//                   ?.join(",")})`,
//                 image: "",
//                 sound: "",
//                 mutable_content: "",
//               };

//               const ownerPayload = {
//                 title: "Booking Submission",
//                 body: "Your booking has successfully submitted. A dog walker will soon accept your booking.",
//                 image: "",
//                 sound: "",
//                 mutable_content: "",
//               };

//               await notificationHelper(
//                 ownerPayload,
//                 [ownerRes[0]?.deviceToken],
//                 ownerRes[0]?.id,
//                 walkerValues,
//                 insertId,
//                 "owner"
//               );

//               await notificationHelper(
//                 walkerPaylod,
//                 [walkerRes[0]?.deviceToken],
//                 ownerRes[0]?.id,
//                 walkerValues,
//                 insertId,
//                 "walker"
//               );
//               res.status(200).json({
//                 code: 202,
//                 code_status: 200,
//                 status: true,
//                 mandate: "MDXXXAXMHA1",
//                 paymentid: 16211,
//               });
//             } else {
//               res.status(400).json({
//                 code: 404,
//                 code_status: 404,
//                 status: true,
//                 message: "walker and owner do not exist",
//               });
//             }
//           }
//         }
//       } else {
//         res.status(501).json({
//           code: 501,
//           code_status: 203,
//           status: false,
//           message: `You already have existing/pending  ${
//             bookingType == "Normals"
//               ? `recurring bookin(s)for the week day :`
//               : `booking(s) on :`
//           }(${unavailableDay
//             ?.map((item) =>
//               bookingType == "Normals" ? item?.bookingDay : item.bookingDate
//             )
//             ?.join(",")})`,
//         });
//       }
//     } else {
//       res
//         .status(404)
//         .json({ code: 404, status: false, message: error?.message });
//     }
//   } catch (error) {
//     res.status(500).json({ code: 500, status: false, message: error?.message });
//   }
// };


const express = require('express');
const mysql = require('mysql2');

const app = express();
const port = 3000;

const db = mysql.createConnection({
  host: 'your-mysql-host',
  user: 'your-mysql-username',
  password: 'your-mysql-password',
  database: 'your-database-name',
});

app.use(express.json());

app.get('/view_submit_completed_booking', async (req, res) => {
  try {
    const date = req.query.date || null;
    const timezone = 'Europe/London';

    if (date) {
      const time = new Date(date).getTime();
      const month = new Date(time).getMonth() + 1;
      const year = new Date(time).getFullYear();
      const select_date = new Date(time).toLocaleString('en-US', { month: 'short', year: 'numeric' });
    } else {
      const currentDate = new Date();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();
      const select_date = currentDate.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    }

    const query = `
      SELECT booking_details.*, owner_walker_mapping.ownerId, owner_walker_mapping.walkerId,
        COUNT(*) as totalbookings, SUM(booking_details.booking_amt) as bookingAMT
      FROM booking_details
      JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
      JOIN users as own ON own.id = owner_walker_mapping.ownerId
      JOIN users as walk ON walk.id = owner_walker_mapping.ownerId
      WHERE MONTH(booking_details.bookingDate) = ? AND YEAR(booking_details.bookingDate) = ?
        AND booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND booking_details.isFulfilled = 1
      GROUP BY owner_walker_mapping.ownerId
      ORDER BY booking_details.bookingDate ASC`;

    const [bookings] = await db.promise().query(query, [month, year]);

    if (bookings.length > 0) {
      for (const d of bookings) {
        let dogList = '';
        d.walker_info = await getUserById(d.walkerId);
        d.owner_info = await getUserById(d.ownerId);
        const dogs = d.dogsid.split(',');
        for (let i = 0; i < dogs.length; i++) {
          const dog = await getDogById(dogs[i]);
          const dogname = dog.dogName;
          dogList = dogList === '' ? dogname : `${dogList}, ${dogname}`;
        }
        d.dogList = dogList;
      }
    }

    const users = await getUsers();

    res.render('admin.view_submit_completed_booking', { bookings, users, select_date });
  } catch (error) {
    console.error(error);
    res.status(500).send('Internal Server Error');
  }
});

async function getUserById(userId) {
  const [user] = await db.promise().query('SELECT * FROM users WHERE id = ?', [userId]);
  return user[0];
}

async function getDogById(dogId) {
  const [dog] = await db.promise().query('SELECT * FROM dogs WHERE id = ?', [dogId]);
  return dog[0];
}

async function getUsers() {
  const [users] = await db.promise().query('SELECT * FROM users WHERE isDeleted = 0 AND userType = "dog-owner"');
  return users;
}

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});








// app.post('/create_payment', async (req, res) => {
//   try {
//     const invoice = Math.floor(Math.random() * 100001);
//     const key = `dogwalker${invoice}`;
    
//     const bookingpaymentData = await db.promise().query('SELECT * FROM BookingPayments WHERE uniqueId = ?', [req.body.paymentid]);
//     const pDate = bookingpaymentData[0][0].bookingStartDate;

//     const payment = await gocardlessClient.payments.create({
//       params: {
//         amount: bookingpaymentData[0][0].amount * 100,
//         currency: 'GBP',
//         charge_date: new Date(pDate).toISOString(), // assuming bookingStartDate is in a valid format
//         links: {
//           mandate: req.body.mandate,
//         },
//         metadata: {
//           invoice_number: `${invoice}`,
//         },
//       },
//       headers: {
//         'Idempotency-Key': key,
//       },
//     });

//     await db.promise().query('UPDATE BookingPayments SET transactionId = ?, paymentStatus = ? WHERE uniqueId = ?', [payment.id, '2', req.body.paymentid]);

//     res.status(200).json({ success: true, paymentId: payment.id });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ success: false, error: 'Internal Server Error' });
//   }
// });

// app.post('/payment_notification', async (req, res) => {
//   try {
//     const bookingId = req.body.paymentid;
//     const userDetail = await db.promise().query('SELECT userId FROM booking_details WHERE bookingId = ?', [bookingId]);
//     const ownerId = userDetail[0][0].userId;

//     const userFCMToken = await db.promise().query('SELECT fcm_token FROM users WHERE id = ?', [ownerId]);
//     const webPlayerIds = [userFCMToken[0][0].fcm_token];

//     const content1 = {
//       en: 'Your booking has successfully submitted. A dog walker will soon accept your booking.',
//     };

//     const title = {
//       en: 'Booking Submission',
//     };

//     const walkersId = req.body.walkers;
//     const createBooking = '1';

//     if (webPlayerIds.length > 0) {
//       const webPlayerId = webPlayerIds.join(',');
//       const type = 'owner';
//       await sendNotification(webPlayerId, content1, title, bookingId, ownerId, type, walkersId, createBooking);

//       const walkersIdString = walkersId.join(',');
//       await db.promise().query(
//         'INSERT INTO notificationapi (walkerid, title, bookingid, ownerid, content, userid, type) VALUES (?, ?, ?, ?, ?, ?, ?)',
//         [walkersIdString, JSON.stringify(title), bookingId, ownerId, JSON.stringify(content1), ownerId, type]
//       );
//     }

//     const webPlayerIdsWalker = [];
//     for (const walkerId of walkersId) {
//       const walkerDetail = await db.promise().query('SELECT fcm_token FROM users WHERE id = ?', [walkerId]);
//       if (walkerDetail[0][0]) {
//         webPlayerIdsWalker.push(walkerDetail[0][0].fcm_token);
//       }
//     }

//     const createBookingWalker = '0';
//     if (webPlayerIdsWalker.length > 0) {
//       const type = 'walker';
//       const webPlayerId = webPlayerIdsWalker.join(',');
//       await sendNotification(webPlayerId, content1, title, bookingId, ownerId, type, walkersId, createBookingWalker);

//       const walkersIdString = walkersId.join(',');
//       const titleWalker = {
//         en: 'New Booking Invitation.',
//       };
//       const contentWalker = {
//         en: 'You have been invited for a new booking. Please check the details & confirm.',
//       };
//       for (const userId12 of walkersId) {
//         await db.promise().query(
//           'INSERT INTO notificationapi (walkerid, title, bookingid, ownerid, content, userid, type) VALUES (?, ?, ?, ?, ?, ?, ?)',
//           [walkersIdString, JSON.stringify(titleWalker), bookingId, ownerId, JSON.stringify(contentWalker), userId12, 'walker']
//         );
//       }
//     }

//     res.status(200).json({
//       code: 200,
//       status: true,
//       code_status: 200,
//       message: 'Your service is booked',
//       bookingId,
//       ownerId,
//       walkersId,
//     });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       code: 500,
//       status: false,
//       code_status: 500,
//       message: 'Internal Server Error',
//     });
//   }
// });



// function redirectCustomer(request, response) {
//   const client = new GoCardless({
//     accessToken: 'your_gc_access_token',
//     environment: 'live', // Change to 'sandbox' for testing
//   });

//   client.redirectFlows.complete(request.body.flowid, { params: { session_token: 'dummy_session_token' } })
//     .then((redirectFlow) => {
//       if (redirectFlow.links.mandate !== '') {
//         // Update the database with mandate and customer information
//         const updateQuery = `UPDATE UserAccount SET mandateid = ?, customerid = ? WHERE flowid = ?`;
//         const updateValues = [redirectFlow.links.mandate, redirectFlow.links.customer, request.body.flowid];

//         pool.query(updateQuery, updateValues, (updateError) => {
//           if (updateError) {
//             console.error(updateError);
//             response.status(500).json({ code: 500, status: true, code_status: 200, message: 'Database error' });
//           } else {
//             response.json({
//               code: 200,
//               status: true,
//               code_status: 200,
//               link: redirectFlow.confirmation_url,
//               mandate: redirectFlow.links.mandate,
//             });
//           }
//         });
//       } else {
//         // Delete record from the database
//         const deleteQuery = `DELETE FROM UserAccount WHERE flowid = ?`;
//         const deleteValues = [request.body.flowid];

//         pool.query(deleteQuery, deleteValues, (deleteError) => {
//           if (deleteError) {
//             console.error(deleteError);
//             response.status(500).json({ code: 500, status: true, code_status: 203, message: 'Database error' });
//           } else {
//             response.json({ code: 500, status: true, code_status: 203, message: 'Please correct account detail' });
//           }
//         });
//       }
//     })
//     .catch((error) => {
//       console.error(error);
//       response.status(500).json({ code: 500, status: false, code_status: 500, message: 'GoCardless error' });
//     });
// }





