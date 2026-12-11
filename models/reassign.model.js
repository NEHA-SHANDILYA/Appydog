const mysql = require("mysql");
const { notificationLog } = require("../utils/helper/notificationStructure");
const connection = require("../config/connection");
const { queryPromise } = require("../utils/helper/queryExec");

// const allTable = (req, res, next) => {
//   try {
//   connection.query(
//     `SELECT owner_walker_mapping.bookingId, ownerinfo.name AS owner_name, walkerinfo.name AS walker_name, booking_details.bookingDate
//     FROM booking_details
//     INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
//     INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
//     INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
//     INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
//     WHERE booking_details.isDeleted = "0" AND booking_details.is_completed = "0"  AND booking_details.isAccepted = 1 and owner_walker_mapping.otherwalker_assign = 0
//     and owner_walker_mapping.rejected = 0 and owner_walker_mapping.approved = 0 group by owner_walker_mapping.bookingId;`,
//     (error, results) => {
//       if (error) {
//         console.error(error);
//         res.status(500).json({ message: "Error fetching users" });
//       } else {
//         res.json(results);
//       }
//     }
//   );
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// //   update request
// const requestAssign = (req, res) => {
//   try {
//   const bookingId = req.params.bookingId;
//   const data = req.body;
//   const query = `UPDATE owner_walker_mapping SET otherwalker_assign = 1 WHERE bookingId IN (${bookingId})`;

//   connection.query(query, async(error, results) => {
//     if (error) {
//       console.error(error);
//       res.status(500).json({ message: "Error updating data" });
//     } else {
//       if (results.affectedRows > 0) {
//         await notificationLog(data, "AssignToAdmin");
//         res.json({ message: `Request for ${bookingId} added successfully` });
//       } else {
//         res.json({ message: `No records updated for ${bookingId}` });
//       }
//     }
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// // get by bookingId

// const getbyId = (req, res, next) => {
//   try {
//   const query = ` SELECT owner_walker_mapping.bookingId, ownerinfo.name AS owner_name, walkerinfo.name AS walker_name,booking_details.serviceName, booking_details.bookingDate
//   FROM booking_details
//   INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
//   INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
//   INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
//   INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
//   WHERE booking_details.isDeleted = "0" AND booking_details.is_completed = "0"  AND booking_details.isAccepted = 1 and owner_walker_mapping.otherwalker_assign = 1
//   and owner_walker_mapping.rejected = 0   group by owner_walker_mapping.bookingId;`;
//   connection.query(query, (error, results) => {
//     if (error) {
//       console.error(error);
//       res.status(500).json({ message: "Error fetching users" });
//     } else {
//       res.json(results);
//     }
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// //   reassigned
// const requestAssignApprov = (req, res) => {
//   try {
//   const bookingId = req.params.bookingId;
//   const { id } = req.body;
//   const query = `update owner_walker_mapping set approved = 1 , walkerId = ${id} where bookingId in (${bookingId}) and owner_walker_mapping.otherwalker_assign = 1
//   and owner_walker_mapping.rejected = 0 and owner_walker_mapping.approved = 0 `;
//   connection.query(query, (error, results) => {
//     if (error) {
//       console.error(error);
//       res.status(500).json({ message: "Error updating data" });
//     } else {
//       if (results.affectedRows > 0) {
//         res.json({ message: `Request for ${bookingId} approved successfully` });
//       } else {
//         res.json({ message: `No records updated for ${bookingId}` });
//       }
//     }
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// // rejected
// const requestAssignReject = (req, res) => {
//   try {
//   const bookingId = req.params.bookingId;
//   const query = `update owner_walker_mapping set rejected = 1  where bookingId in (${bookingId}) and owner_walker_mapping.otherwalker_assign = 1
//   and owner_walker_mapping.rejected = 0 and owner_walker_mapping.approved = 0 `;
//   connection.query(query, (error, results) => {
//     if (error) {
//       console.error(error);
//       res.status(500).json({ message: "Error updating data" });
//     } else {
//       if (results.affectedRows > 0) {
//         res.json({ message: `Request for ${bookingId} rejected` });
//       } else {
//         res.json({ message: `No records updated for ${bookingId}` });
//       }
//     }
//   });
// } catch (error) {
//   res.status(500).json({ message: error?.message });
// }
// };

// // check walker is free or not on the given date

// const availableWalker = (req, res) => {
//   try {
//     const { details } = req.body;
//     const allPromiseDetails = details?.map((info) => {
//       const { date, serviceName } = info;
//       console.log("serviceName", serviceName);
//       const query = `select u.id,u.name from users as u inner join owner_walker_mapping as o_w_m on o_w_m.walkerId = u.id
// 						inner join booking_master as b on o_w_m.bookingId = b.bookingId
//                         inner join booking_details ON booking_details.bookingId = o_w_m.bookingId
//                         where booking_details.bookingDate <> '${date}' and booking_details.serviceName  NOT IN   ('${serviceName}') group by u.id`;
//       console.log(query);
//       return new Promise((resolve, reject) => {
//         connection.query(query, (error, result) => {
//           if (error) {
//             console.error(error);
//             reject(error);
//           } else {
//             resolve(result);
//           }
//         });
//       });
//     });
//     Promise.all(allPromiseDetails)
//       .then((results) => {
//         const uniqueIds = details.map((info) => info.uniqueId);
//         const finalResult = results.map((result, index) => {
//           const uniqueId = uniqueIds[index];
//           const details = result.map((row) => ({
//             id: row.id,
//             name: row.name,
//           }));
//           return { uniqueId, details };
//         });

//         if (finalResult.length > 0) {
//           res.json({
//             results: finalResult,
//             message: `${finalResult.length} result(s) retrieved successfully`,
//           });
//         } else {
//           res.json({
//             message: "No results were retrieved for the provided details",
//           });
//         }
//       })
//       .catch((error) => {
//         console.error(error);
//         res.status(500).json({ message: "Error retrieving results" });
//       });
//   } catch (error) {
//     console.log("ERROR: ", error?.message);
//   }
// };

const allTable = (req, res, next) => {
  try {
  connection.query(
    `SELECT booking_details.bookingId, ownerinfo.id as ownerIId,ownerinfo.name AS owner_name, walkerinfo.id as walkerId,walkerinfo.name AS walker_name, booking_details.bookingDate
    FROM booking_details
    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
    INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
    INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
    INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
    WHERE booking_details.isDeleted = "0" AND booking_details.is_completed = "0" and booking_master.isCancelled = 0 group by booking_details.bookingId`,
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

// insert into admin_notification

const adminRequestTable = async (req, res, next) => {
  try {
    const detailsArray = req.body.details;

    for (const detail of detailsArray) {
      const { bookingId, walkerId, ownerId, assigned } = detail;

      const currentTimestamp = new Date();
      const formattedCurrentTimestamp = currentTimestamp.toISOString().slice(0, 19).replace('T', ' ');
      const unixTimestamp = Math.floor(currentTimestamp / 1000);

      const walkerQuery = `SELECT name FROM users WHERE id = ?`;
      const walkerValues = [walkerId];
      const walkerQueryResult = await queryPromise(walkerQuery, walkerValues);

      if (walkerQueryResult.error || walkerQueryResult.results?.length === 0) {
        res.status(404).json({ message: `Walker with ID ${walkerId} not found` });
        return;
      }

      const walkerName = walkerQueryResult[0]?.name;
      const Newmessage = `${walkerName} has assigned this booking to Admin.`;

      const adminNotificationQuery = `
        INSERT INTO admin_notification (bookingid, walkerId, ownerid, assigned, title, message, createdOn, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const adminNotificationValues = [
        bookingId, walkerId, ownerId, assigned, "Booking Assigned", Newmessage, unixTimestamp, formattedCurrentTimestamp
      ];

      const adminNotificationResult = await queryPromise(adminNotificationQuery, adminNotificationValues);
      const { error, results } = adminNotificationResult;

      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error inserting data into admin_notification" });
        return;
      }
    }

    res.json({ message: "Inserted successfully" });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};





//   update request
const requestAssign = (req, res) => {
  try {
  const bookingId = req.params.bookingId;
  const data = req.body;
  // const query = `update owner_walker_mapping set status = 0 , walkerassign_admin = 1 where bookingId in (${bookingId})`;
  const query = `UPDATE owner_walker_mapping
  INNER JOIN admin_notification ON admin_notification.bookingid = owner_walker_mapping.bookingId
  SET owner_walker_mapping.status = 0,
      owner_walker_mapping.walkerassign_admin = 1,
      admin_notification.assigned = 1
  WHERE owner_walker_mapping.bookingId in (${bookingId})`;

  connection.query(query, async(error, results) => {
    if (error) {
      console.error(error);
      res.status(500).json({ message: "Error updating data" });
    } else {
      if (results.affectedRows > 0) {
        await notificationLog(data, "AssignToAdmin");
        res.json({ message: `Request for ${bookingId} added successfully` });
      } else {
        res.json({ message: `No records updated for ${bookingId}` });
      }
    }
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// get by bookingId

const getbyId = (req, res, next) => {
  try {
  const query = ` SELECT owner_walker_mapping.bookingId, ownerinfo.name AS owner_name, walkerinfo.name AS walker_name,booking_details.serviceName, booking_details.bookingDate
  FROM booking_details
  INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
  INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
  INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
  INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
   WHERE booking_details.isDeleted = "0" AND booking_details.is_completed = "0" and booking_master.isCancelled = 0  group by owner_walker_mapping.bookingId;`;
  connection.query(query, (error, results) => {
    if (error) {
      console.error(error);
      res.status(500).json({ message: "Error fetching users" });
    } else {
      res.json(results);
    }
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

//   reassigned
const requestAssignApprov = (req, res) => {
  try {
    const currentTimestamp = new Date();
    const formattedCurrentTimestamp = currentTimestamp.toISOString().slice(0, 19).replace('T', ' ');
  const bookingId = req.params.bookingId;
  const { id } = req.body;
  const query = `UPDATE owner_walker_mapping
  INNER JOIN admin_notification ON owner_walker_mapping.bookingId = admin_notification.bookingid
  SET owner_walker_mapping.walkerId = ${id}, owner_walker_mapping.status = 1 , owner_walker_mapping.walkerassign_admin = 0,
  admin_notification.assigned = 0,admin_notification.updated_at = '${formattedCurrentTimestamp}'
  WHERE owner_walker_mapping.bookingId IN (${bookingId});
   `;
  connection.query(query, (error, results) => {
    // console.log(query)
    if (error) {
      console.error(error);
      res.status(500).json({ message: "Error updating data" });
    } else {
      if (results.affectedRows > 0) {
        res.json({ message: `Request for ${bookingId} approved successfully` });
      } else {
        res.json({ message: `No records updated for ${bookingId}` });
      }
    }
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// rejected
const requestAssignReject = (req, res) => {
  try {
  const bookingId = req.params.bookingId;
  const query = `update owner_walker_mapping set rejected = 1,owner_walker_mapping.status = 1 , owner_walker_mapping.walkerassign_admin = 0 where bookingId in (${bookingId})  
  and owner_walker_mapping.rejected = 0 and owner_walker_mapping.approved = 0 `;
  connection.query(query, (error, results) => {
    if (error) {
      console.error(error);
      res.status(500).json({ message: "Error updating data" });
    } else {
      if (results.affectedRows > 0) {
        res.json({ message: `Request for ${bookingId} rejected` });
      } else {
        res.json({ message: `No records updated for ${bookingId}` });
      }
    }
  });
} catch (error) {
  res.status(500).json({ message: error?.message });
}
};

// check walker is free or not on the given date

const availableWalker = (req, res) => {
  try {
    const { details } = req.body;
    const allPromiseDetails = details?.map((info) => {
      const { date, serviceName } = info;
      // console.log("serviceName", serviceName);
      const serviceNameList = serviceName.map(service => `'${service}'`).join(',');
      // const query = `SELECT u.id, u.name FROM users AS u
      //               INNER JOIN owner_walker_mapping AS o_w_m ON o_w_m.walkerId = u.id
      //               INNER JOIN booking_master AS b ON o_w_m.bookingId = b.bookingId
      //               INNER JOIN booking_details ON booking_details.bookingId = o_w_m.bookingId
      //               WHERE booking_details.bookingDate <> '${date}' AND booking_details.serviceName NOT IN (${serviceNameList})
      //               GROUP BY u.id`;

      const query = `SELECT u.id, u.name
FROM users AS u
LEFT JOIN owner_walker_mapping AS o_w_m ON o_w_m.walkerId = u.id
LEFT JOIN booking_details AS b ON o_w_m.bookingId = b.bookingId
WHERE u.userType = 'dog-walker'
  AND u.isDeleted = 0
  AND u.client_status = 'active'
  AND u.id NOT IN (
    SELECT o_w_m2.walkerId
    FROM owner_walker_mapping AS o_w_m2
    INNER JOIN booking_details AS b2 ON o_w_m2.bookingId = b2.bookingId
    WHERE b2.bookingDate = '${date}' AND b2.serviceName in (${serviceNameList})
  )
GROUP BY u.id`;

      // console.log(query);
      return new Promise((resolve, reject) => {
        connection.query(query, (error, result) => {
          if (error) {
            console.error(error);
            reject(error);
          } else {
            resolve(result);
          }
        });
      });
    });
    Promise.all(allPromiseDetails)
      .then((results) => {
        const uniqueIds = details.map((info) => info.uniqueId);
        const finalResult = results.map((result, index) => {
          const uniqueId = uniqueIds[index];
          const details = result.map((row) => ({
            id: row.id,
            name: row.name,
          }));
          return { uniqueId, details };
        });

        if (finalResult.length > 0) {
          res.json({
            results: finalResult,
            message: `${finalResult.length} result(s) retrieved successfully`,
          });
        } else {
          res.json({
            message: "No results were retrieved for the provided details",
          });
        }
      })
      .catch((error) => {
        console.error(error);
        res.status(500).json({ message: "Error retrieving results" });
      });
  } catch (error) {
    console.log("ERROR: ", error?.message);
  }
};


// for same schedule
const availableWalkerSameSchedule = (req, res) => {
  try {
    const { details } = req.body;
    const allPromiseDetails = details?.map((info) => {
      const { date, serviceName } = info;
      // console.log("serviceName", serviceName);
      const serviceNameList = serviceName.map(service => `'${service}'`).join(',');
      const dateList = date.map(d => `'${d}'`).join(',');
      const query = `SELECT u.id, u.name
FROM users AS u
LEFT JOIN owner_walker_mapping AS o_w_m ON o_w_m.walkerId = u.id
LEFT JOIN booking_details AS b ON o_w_m.bookingId = b.bookingId
WHERE u.userType = 'dog-walker'
  AND u.isDeleted = 0
  AND u.client_status = 'active'
  AND u.id NOT IN (
    SELECT o_w_m2.walkerId
    FROM owner_walker_mapping AS o_w_m2
    INNER JOIN booking_details AS b2 ON o_w_m2.bookingId = b2.bookingId
    WHERE b2.bookingDate in (${dateList}) AND b2.serviceName in (${serviceNameList})
  )
GROUP BY u.id`;

      // console.log(query);
      return new Promise((resolve, reject) => {
        connection.query(query, (error, result) => {
          if (error) {
            console.error(error);
            reject(error);
          } else {
            resolve(result);
          }
        });
      });
    });
    Promise.all(allPromiseDetails)
      .then((results) => {
        const uniqueIds = details.map((info) => info.uniqueId);
        const finalResult = results.map((result, index) => {
          const uniqueId = uniqueIds[index];
          const details = result.map((row) => ({
            id: row.id,
            name: row.name,
          }));
          return { uniqueId, details };
        });

        if (finalResult.length > 0) {
          res.json({
            results: finalResult,
            message: `${finalResult.length} result(s) retrieved successfully`,
          });
        } else {
          res.json({
            message: "No results were retrieved for the provided details",
          });
        }
      })
      .catch((error) => {
        console.error(error);
        res.status(500).json({ message: "Error retrieving results" });
      });
  } catch (error) {
    console.log("ERROR: ", error?.message);
  }
};

module.exports = {
  allTable,
  requestAssign,
  getbyId,
  requestAssignApprov,
  requestAssignReject,
  availableWalker,
  adminRequestTable,
  availableWalkerSameSchedule
};
