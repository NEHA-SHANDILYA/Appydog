const query = require('../db/db-connection');

const createTemplate = async (params) => {
    try {
        const sql = `INSERT INTO template (page, email, subject, template ) VALUES (?,?,?,?)`;
        return await query(sql, [params.page, params.email, params.subject, params.template]);
    } catch (error) {
        throw error
    }
}

const createTemplateCat = async (params) => {
    try {
        const sql = `INSERT INTO template (page) VALUES (?)`;
        return await query(sql, [params.page]);
    } catch (error) {
        throw error
    }
}

const updateTemplates = async (params) => {
    try {
        const sql = `UPDATE template SET email = '${params.email}', subject = '${params.subject}', template = '${params.template}' WHERE page= '${params.page}'`;
        return await query(sql);
    } catch (error) {
        throw error
    }
}

const getTemplateById = async (id) => {

    try {
        const sql = `SELECT * FROM template WHERE id =${id}`;
        return await query(sql)
    } catch (error) {
        throw error
    }

}


const getAllTemplates = async () => {
    let sql = `SELECT * FROM template WHERE 1`;
    return await query(sql)
}

const getPageTemplates = async () => {
    let sql = `SELECT * FROM template WHERE 1`;
    return await query(sql)
}

const deleteTemplates = async (id) => {
    try {
        const sql = `DELETE FROM template WHERE id = ${id}`;
        return await query(sql)
    } catch (error) {
        throw error;
    }
}
const createPages = async (params) => {
    try {
        const sql = `INSERT INTO template (page) VALUES (?)`;
        return await query(sql, [params.page]);
    } catch (error) {
        throw error
    }
}

const updatePages = async (params) => {
    try {
        const sql = `UPDATE template SET page = '${params.page}' WHERE id= '${params.id}'`;
        return await query(sql);
    } catch (error) {
        throw error
    }
}
const deletePages = async (id) => {
    try {
        const sql = `DELETE FROM template WHERE id = ${id}`;
        return await query(sql)
    } catch (error) {
        throw error;
    }
}

module.exports = {
    createTemplate,
    getTemplateById,
    getAllTemplates,
    updateTemplates,
    deleteTemplates,
    getPageTemplates,
    createPages,
    updatePages,
    deletePages,
    createTemplateCat
}






// const mysql = require('mysql');

// // Create a MySQL connection
// const connection = mysql.createConnection({
//   host: 'your_database_host',
//   user: 'your_database_user',
//   password: 'your_database_password',
//   database: 'your_database_name',
// });

// connection.connect((err) => {
//   if (err) {
//     console.error('Error connecting to MySQL:', err);
//     return;
//   }
//   console.log('Connected to MySQL');
// });

// async function resignAdminWalkerSingleBooking(walkerId, uniqueId, bookingId, bookingDate, notificationId) {
//   const date = new Date().toISOString().slice(0, 19).replace('T', ' ');

//   try {
//     const [walkerExist] = await queryAsync('SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?', [walkerId, bookingId]);

//     if (walkerExist) {
//       const ownerId = walkerExist.ownerId;
//       const [bookingExist] = await queryAsync('SELECT * FROM BookingDetails WHERE uniqueId = ?', [uniqueId]);

//       if (bookingExist) {
//         const time = Math.floor(Date.now() / 1000);
//         const dgBookingId = 'dg' + time;

//         const [booking] = await queryAsync(
//           'INSERT INTO BookingMaster (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
//           [dgBookingId, ownerId, 'normal', 0, bookingExist.subTotal, 1, bookingDate, bookingDate, time]
//         );

//         if (booking) {
//           const accountExists = await queryAsync('SELECT * FROM UserAccount WHERE ownerid = ? AND mandateid != ""', [ownerId]);

//           if (accountExists.length > 0) {
//             const mandateid = accountExists[0].mandateid;

//             const insertData = {
//               userId: bookingExist.userId,
//               bookingId: booking.bookingId,
//               serviceId: bookingExist.serviceId,
//               serviceName: bookingExist.serviceName,
//               rate: bookingExist.rate,
//               numOfDogs: bookingExist.numOfDogs,
//               dogsid: bookingExist.dogsid,
//               subTotal: bookingExist.subTotal,
//               bookingDate: bookingExist.bookingDate,
//               bookingDay: bookingExist.bookingDay,
//               pickup: bookingExist.pickup,
//               dropOff: bookingExist.dropOff,
//               isFulfilled: bookingExist.isFulfilled,
//               isDeleted: bookingExist.isDeleted,
//               createdOn: bookingExist.createdOn,
//               is_completed: bookingExist.is_completed,
//             };

//             const [insertBooking] = await queryAsync('INSERT INTO BookingDetails SET ?', insertData);

//             const updateBooking = await queryAsync('UPDATE BookingDetails SET isDeleted = 1 WHERE uniqueId = ?', [uniqueId]);

//             const acceptBooking = await queryAsync(
//               'INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
//               [ownerId, walkerId, booking.bookingId, 0, date, 1, date]
//             );

//             if (acceptBooking) {
//               const updateDetails = {
//                 is_deleted: 1,
//               };

//               await queryAsync('UPDATE NotificationApi SET ? WHERE id = ?', [updateDetails, notificationId]);

//               const url1 = '';
//               const content1 = {
//                 en: 'You have successfully re-assigned the booking to the admin.',
//               };
//               const title = {
//                 en: 'Booking Assign To Admin',
//               };

//               const walker = await queryAsync('SELECT * FROM User WHERE id = ?', [walkerId]);
//               const webPlayerIdWalker = walker[0].fcm_token;
//               const walkerIdVar = walkerId;
//               const title12 = Object.values(title).join(',');
//               const content12 = Object.values(content1).join(',');

//               const result1 = await bookingConfirm(webPlayerIdWalker, content1, url1, title, walkerIdVar);

//               const insertNotification = {
//                 walkerid: walkerIdVar,
//                 title: title12,
//                 bookingid: booking.bookingId,
//                 ownerid: ownerId,
//                 content: content12,
//                 userid: walkerIdVar,
//                 type: 'walker',
//               };
//               await queryAsync('INSERT INTO NotificationApi SET ?', insertNotification);

//               const walkerData = await queryAsync('SELECT * FROM User WHERE id = ?', [walkerId]);

//               const adminData = {
//                 title: 'Booking Assigned',
//                 message: `${walkerData[0].name} has assigned this booking to Admin.`,
//                 bookingid: booking.bookingId,
//                 walkerId: walkerIdVar,
//                 ownerid: ownerId,
//                 assigned: 0,
//                 createdOn: time,
//                 created_at: date,
//               };

//               await queryAsync('INSERT INTO admin_notification SET ?', adminData);

//               return 1;
//             } else {
//               return -3;
//             }
//           } else {
//             return -2;
//           }
//         }
//       } else {
//         return 0;
//       }
//     } else {
//       return -1;
//     }
//   } catch (error) {
//     console.error('Error:', error);
//     return -99; // Some generic error code
//   }
// }

// function queryAsync(sql, params) {
//   return new Promise((resolve, reject) => {
//     connection.query(sql, params, (error, results) => {
//       if (error) {
//         reject(error);
//         return;
//       }
//       resolve(results);
//     });
//   });
// }

// async function bookingConfirm(webPlayerIdWalker, content, url, title, walkerId) {
//   // Implement your logic for sending notifications to the walker (equivalent to $this->bookingconfirm in PHP)
//   // You can use FCM or any other notification service here
//   // Example:
//   // Send notification to the walker with the provided details
//   // You may need to use a suitable package or API for sending notifications in your Node.js application
//   // For demonstration purposes, we'll just log the details
//   console.log(`Notification sent to walker ${walkerId}: ${JSON.stringify({ title, content, url })}`);
//   // return appropriate result or status
// }

// // Example usage:
// resignAdminWalkerSingleBooking(1, 'unique123', 123, '2024-02-14', 456).then((result) => {
//   console.log('Result:', result);
// });

// // Close the MySQL connection when done
// connection.end();
