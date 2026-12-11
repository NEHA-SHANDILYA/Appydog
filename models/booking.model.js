const mysql = require("mysql");
const { notificationLog } = require("../utils/helper/notificationStructure");
const { queryPromise } = require("../utils/helper/queryExec");
const connection = require("../config/connection");
const { log } = require("winston");
const {} = require("../utils/helper/multiQuery");
const { availableWalker } = require("../utils/helper/walkerAvail");
const { notificationHelper } = require("../utils/helper/notification");
const { sendGlobalNotification } = require("../utils/helper/notification");
const { bookingValueUpdation } = require("../utils/helper/bookingValueUpd");
const {
  discountCalculator,
  subTotalCalculator,
} = require("../utils/helper/discountModifider");
const moment = require("moment");

// const allbookings = (req, res, next) => {
//   try {
//     connection.query(
//       'SELECT booking_details.uniqueId as id,booking_details.bookingId as bookingId , ownerinfo.name AS Owner, ownerinfo.id AS ownerId, doginfo.dogName, booking_details.serviceName, booking_master.bookingType, DATE_FORMAT(booking_details.bookingDate, "%Y-%m-%d") as bookingDate, walkerinfo.name as Walker, walkerinfo.id as WalkerId, booking_details.createdOn FROM `booking_details` INNER JOIN `booking_master` ON `booking_master`.`bookingId`= `booking_details`.`bookingId` INNER JOIN `owner_walker_mapping`  ON `owner_walker_mapping`.`bookingId` = `booking_master`.`bookingId` INNER JOIN `users` as `ownerinfo` ON `owner_walker_mapping`.`ownerId` = `ownerinfo`.`id` INNER JOIN `users` as `walkerinfo`  ON `owner_walker_mapping`.`walkerId` = `walkerinfo`.`id` INNER JOIN `dogs` as `doginfo`  ON `booking_details`.dogsid = `doginfo`.`id` LEFT JOIN (SELECT `id`, GROUP_CONCAT(`dogName`) as `dogsname`  FROM `dogs` GROUP BY `id`) AS `subquery` ON `subquery`.`id`=`booking_details`.`dogsid` WHERE `booking_details`.`isDeleted` = "0" AND `booking_details`.`is_completed` = "0" and booking_details.isAccepted = 1 and booking_master.isCancelled = 0 and booking_master.isEveryWeek = 0 AND doginfo.isDeleted = 0 AND doginfo.is_dead = 0',
//       (error, results) => {
//         if (error) {
//           console.error(error);
//           res.status(500).json({ message: "Error fetching users" });
//         } else {
//           res.json(results);
//         }
//       }
//     );
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };

const allbookings = (req, res, next) => {
  try {
    connection.query(
      `SELECT
        booking_details.uniqueId as id,
        booking_details.bookingId as bookingId,
        ownerinfo.name AS Owner,
        ownerinfo.id AS ownerId,
        GROUP_CONCAT(doginfo.dogName SEPARATOR ', ') AS dogName,
        booking_details.serviceName,
        booking_master.bookingType,
        DATE_FORMAT(booking_details.bookingDate, "%Y-%m-%d") as bookingDate,
        walkerinfo.name as Walker,
        walkerinfo.id as WalkerId,
        booking_details.createdOn
      FROM booking_details
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
      INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
      INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      INNER JOIN dogs AS doginfo ON FIND_IN_SET(doginfo.id, booking_details.dogsid) > 0
      WHERE booking_details.isDeleted = "0"
        AND booking_details.is_completed = "0"
        AND booking_details.isAccepted = 1
        AND booking_master.isCancelled = 0
        
        AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
      GROUP BY booking_details.uniqueId
      order by booking_details.bookingDate asc`,
      (error, results) => {
        if (error) {
          console.error(error);
          return res.status(500).json({ message: "Error fetching bookings" });
        }

        res.json(results);
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// owner api
// app.get('/active-dog-owners', async (req, res) => {
const allowners = (req, res, next) => {
  try {
    connection.query(
      "SELECT name FROM `users` WHERE userType = 'dog-owner' AND client_status = 'active' and isDeleted = 0 and name <> '' order by name asc ",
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
// walker api
const allwalkers = (req, res, next) => {
  try {
    connection.query(
      "SELECT id,name FROM `users` WHERE userType = 'dog-walker' AND client_status = 'active' and isDeleted = 0 and name <> '' order by name asc ",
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
// services
const allservices = (req, res, next) => {
  try {
    connection.query(
      `SELECT serviceId,serviceName FROM service_master where isDeleted = 0;`,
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
// booking-type
const allbookingtype = (req, res, next) => {
  try {
    connection.query(
      "SELECT DISTINCT booking_master.bookingType FROM booking_master;",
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
// update api
const updateBookingById = (req, res, next) => {
  try {
    const newServiceName = req.body.serviceName;
    const bookingId = req.params.id;
    const query = `UPDATE booking_details SET serviceName = '${newServiceName}' WHERE uniqueId = ${bookingId} AND booking_details.isDeleted = 0 AND booking_details.is_completed = 0 and booking_details.isAccepted = 1`;
    // console.log(query)
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
      } else if (results.affectedRows === 0) {
        res
          .status(404)
          .json({ message: `Booking with bookingId ${bookingId} not found` });
      } else {
        res.json({
          message: `Booking with bookingId ${bookingId} updated successfully`,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Reassign

const updwalker = async (req, res) => {
  try {
    const data = req.body;
    const bookingIds = data?.map((item) => item.bookingId)?.join(",");
    const walkerIds = data?.map((item) => item.walkerId)?.join(",");

    const date = new Date().toISOString().slice(0, 19).replace("T", " ");
    const discountInfo = await discountCalculator(data, bookingIds);

    const multiQuery = discountInfo?.map(async (info) => {
      const query1 = `SELECT bookingId FROM booking_details WHERE uniqueId = ?`;
      const value1 = [info?.uniqueId];
      const [result1] = await queryPromise(query1, value1);

      const query3 = `SELECT * FROM booking_details WHERE uniqueId = ?`;
      const value3 = [info?.uniqueId];
      const [result3] = await queryPromise(query3, value3);

      const query2 = `SELECT * FROM owner_walker_mapping WHERE bookingId = ?`;
      const value2 = [result1?.bookingId];
      const [result2] = await queryPromise(query2, value2);

      const time = Math.floor(Date.now() / 1000);
      const dgBookingId = "dg" + time;

      const booking = await queryPromise(
        "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          dgBookingId,
          result3.userId,
          "normal",
          0,
          info?.Subtotal,
          1,
          result3.bookingDate,
          result3.bookingDate,
          time,
        ]
      );

      const insertData = {
        userId: result3.userId,
        bookingId: booking.insertId,
        serviceId: info?.serviceId || result3.serviceId,
        serviceName: info?.serviceName || result3.serviceName,
        rate: result3.rate,
        numOfDogs: result3.numOfDogs,
        dogsid: result3.dogsid,
        bookingDate: result3.bookingDate,
        bookingDay: result3.bookingDay,
        pickup: result3.pickup,
        dropOff: result3.dropOff,
        isFulfilled: result3.isFulfilled,
        isDeleted: 0,
        createdOn: result3.createdOn,
        is_completed: 0,
        subTotal: info?.Subtotal || result3.subTotal,
        booking_discount: info?.discount || result3.booking_discount,
        discount_type: info?.discount_type || result3.discount_type,
      };

      const insertBooking = await queryPromise(
        "INSERT INTO booking_details SET ?",
        insertData
      );

      const updateBookingPayments = await queryPromise(
        "UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND bookingStartDate = ?",
        [booking.insertId, result1?.bookingId, result3.bookingDate]
      );

      const acceptBooking = await queryPromise(
        "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          result3.userId,
          info?.walkerId || result2.walkerId,
          booking.insertId,
          1,
          date,
          0,
          date,
        ]
      );

      const updateBooking = await queryPromise(
        "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
        [info?.uniqueId]
      );

      return {
        bookingId: booking.insertId,
        walkerId: result2.walkerId,
        userId: result3.userId,
        oldBookingid: result1.bookingId,
        newWalkerID: info?.walkerId || result2.walkerId,
      };
    });

    const old_walker_values = await Promise.all(multiQuery);

    const allRowsAffectedOne = old_walker_values.every(
      (result) => result?.bookingId
    );

    if (allRowsAffectedOne) {
      const fetchSubTotal = await subTotalCalculator(discountInfo);

      if (fetchSubTotal) {
        old_walker_values.forEach(async (result) => {
          const old_values = result.walkerId;
          const newBookingid = result.bookingId;
          const ownerId = result.userId;
          const oldBookingid = result.oldBookingid;
          const newWalkerId = result.newWalkerID;

          const OldWalkerQuery = `select deviceToken,userType from users where id = ?`;
          const OldwalkerValues = [old_values];
          const OldWalkerRes = await queryPromise(
            OldWalkerQuery,
            OldwalkerValues
          );

          const NewWalkerQuery = `select deviceToken,userType from users where id = ?`;
          const NewWalkerValues = [newWalkerId];
          const NewwalkerRes = await queryPromise(
            NewWalkerQuery,
            NewWalkerValues
          );

          const OldwalkerId = [OldWalkerRes[0]?.deviceToken];
          const OldwalkerPayload = {
            notification: {
              title: "Booking Re-assigned",
              body: "Your bookings have been re-assigned by admin.",
              mutable_content: true,
              sound: "Tri-tone",
              image: "",
            },
            data: {
              url: "",
              dl: "",
            },
          };

          sendGlobalNotification(
            OldwalkerId,
            OldwalkerPayload,
            ownerId,
            old_values,
            oldBookingid,
            "walker"
          );

          const NewwalkerId = [NewwalkerRes[0]?.deviceToken];
          const NewwalkerPayload = {
            notification: {
              title: "New Booking Invitation.",
              body: `(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.`,
              mutable_content: true,
              sound: "Tri-tone",
              image: "",
            },
            data: {
              url: "",
              dl: "",
            },
          };

          sendGlobalNotification(
            NewwalkerId,
            NewwalkerPayload,
            ownerId,
            newWalkerId,
            newBookingid,
            "walker"
          );
        });

        res.json({
          message: `Bookings ${bookingIds} updated with id ${walkerIds}`,
        });
      } else {
        res.json({
          message: `Couldn't update bookings in booking_master`,
        });
      }
    } else {
      res.json({
        message: `No rows were updated for bookings ${bookingIds}`,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

// Get all bookings by unique id
const bookingById = (req, res) => {
  try {
    const id = req.params.id;
    const query = `SELECT
        booking_details.uniqueId as id,
       
        ownerinfo.name AS Owner,
        ownerinfo.id AS ownerId,
        GROUP_CONCAT(doginfo.dogName SEPARATOR ', ') AS dogName,
         booking_details.serviceId,
        booking_details.serviceName,
        booking_master.bookingType,
        DATE_FORMAT(booking_details.bookingDate, "%Y-%m-%d") as bookingDate,
        walkerinfo.name as Walker,
        walkerinfo.id as WalkerId,
        booking_details.createdOn,
        booking_details.booking_discount,
        booking_details.discount_type
      FROM booking_details
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
      INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
      INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      INNER JOIN dogs AS doginfo ON FIND_IN_SET(doginfo.id, booking_details.dogsid) > 0
      WHERE booking_details.isDeleted = "0"
        AND booking_details.is_completed = "0"
        AND booking_details.isAccepted = 1
        AND booking_master.isCancelled = 0
      
        AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0 and booking_details.uniqueId IN (${id})
      GROUP BY booking_details.uniqueId`;
    // console.log(query)
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching booking" });
      } else {
        if (results.length === 0) {
          res.status(404).json({ message: "Booking not found" });
        } else {
          res.json(results);
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const markBookingAsDeleted = async (req, res) => {
  try {
    const bookings = req.body;
    const uniqueIds = req.params.bookingIds.split(",");
    const updatedUniqueIds = uniqueIds.join(", ");
    if (!Array.isArray(bookings) || bookings.length === 0) {
      res.status(400).send("Invalid input: bookings must be a non-empty array");
      return;
    }

    const bookingIds = bookings.map((booking) => booking.bookingId);
    const uniqueBookingIds = [...new Set(bookingIds)];
    const updatedBookingIds = uniqueBookingIds.join(",");

    // get bookingId by uniqueId
    const BookingUpdate = `SELECT bookingId FROM booking_details WHERE uniqueId IN (${updatedUniqueIds})`;
    const updatedValue = await queryPromise(BookingUpdate);

    const sql = `UPDATE booking_details SET isDeleted = "1" WHERE uniqueId IN (${updatedUniqueIds}) AND isDeleted = "0" AND is_completed = "0" AND booking_details.isAccepted = 1`;

    connection.query(sql, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          await bookingValueUpdation(updatedValue);

          for (const booking of bookings) {
            const { bookingId, ownerId, walkerId, date } = booking;

            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
        res.status(200).json({
          message: `${numUpdated} booking(s) marked as deleted successfully`,
        });
      }
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: error?.message });
  }
};

const getdateallbookingById = (req, res) => {
  try {
    const {
      owner,
      walker,
      service,
      bookingType,
      bookingStartDate,
      bookingEndDate,
    } = req.body;

    // Base query
    let query = `
      SELECT
        bd.uniqueId as id,
        o.name AS Owner,
        o.id AS ownerId,
        GROUP_CONCAT(d.dogName SEPARATOR ', ') AS dogName,
        bd.serviceName,
        bm.bookingType,
        DATE_FORMAT(bd.bookingDate, "%Y-%m-%d") as bookingDate,
        w.name as Walker,
        w.id as WalkerId,
        bd.createdOn
      FROM booking_details bd
      INNER JOIN booking_master bm ON bm.bookingId = bd.bookingId
      INNER JOIN owner_walker_mapping owm ON owm.bookingId = bm.bookingId
      INNER JOIN users o ON owm.ownerId = o.id
      INNER JOIN users w ON owm.walkerId = w.id
      INNER JOIN dogs d ON d.id IN (
        SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(bd.dogsid, ',', numbers.n), ',', -1) AS dogId
        FROM (
          SELECT 1 n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
          UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
          UNION ALL SELECT 10
        ) numbers
        WHERE CHAR_LENGTH(bd.dogsid) - CHAR_LENGTH(REPLACE(bd.dogsid, ',', '')) >= numbers.n - 1
      )
      WHERE bd.isDeleted = 0
        AND bd.is_completed = 0
        AND bd.isAccepted = 1
        AND bm.isCancelled = 0
        AND d.isDeleted = 0
        AND d.is_dead = 0
    `;

    // Apply filters
    const filters = [];
    if (owner) filters.push(`o.name = ${connection.escape(owner)}`);
    if (walker) filters.push(`w.name = ${connection.escape(walker)}`);
    if (service) filters.push(`bd.serviceName = ${connection.escape(service)}`);
    if (bookingType)
      filters.push(`bm.bookingType = ${connection.escape(bookingType)}`);
    if (bookingStartDate && bookingEndDate) {
      filters.push(
        `bd.bookingDate BETWEEN ${connection.escape(
          bookingStartDate
        )} AND ${connection.escape(bookingEndDate)}`
      );
    }

    if (filters.length) {
      query += " AND " + filters.join(" AND ");
    }

    query += ` GROUP BY bd.uniqueId order by bd.bookingDate asc`;
    // console.log(query);
    // Execute query
    connection.query(query, (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    console.error("Unexpected error: ", error);
    res.status(500).json({ message: "Unexpected error occurred" });
  }
};

// VIEW PENDING..

const viewpending = (req, res, next) => {
  try {
    connection.query(
      `SELECT 
    booking_details.bookingId AS id,
    (@row_number := @row_number + 1) AS Sr_No, ownerinfo.id as ownerId,walkerinfo.id as walkerId,
    IF(
        booking_master.bookingType <> 'Normals',
        CONCAT(booking_details.bookingDay, ", ", booking_details.bookingDate, " - ", booking_details.serviceName, ' ', booking_master.bookingType, ' Booking'),
        CONCAT('Every', ' ',booking_details.bookingDay, " - ", booking_details.serviceName, ' ', booking_master.bookingType, ' Booking')
    ) AS Booking_detail,
    ownerinfo.name AS Dog_Owner_Detail,
    walkerinfo.name AS Assigned_Walker,
    booking_details.createdOn AS Created_on
FROM 
    booking_details 
    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
    INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
    INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
    INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id,
    (SELECT @row_number := 0) AS t 
WHERE 
    booking_details.isDeleted = "0" 
    AND booking_master.isCancelled = "0" 
    AND booking_details.isAccepted = "0" 
GROUP BY 
    id, Booking_detail;
    ;`,
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching users" });
        } else {
          const groupedBookings = results.reduce((acc, booking) => {
            const existingBooking = acc.find((item) => item.id === booking.id);
            if (existingBooking) {
              existingBooking.booking_details.push(booking.Booking_detail);
            } else {
              acc.push({
                id: booking.id,
                Sr_No: booking.Sr_No,
                ownerId: booking.ownerId,
                walkerId: booking.walkerId,
                booking_details: [booking.Booking_detail],
                Dog_Owner_Detail: booking.Dog_Owner_Detail,
                Assigned_Walker: booking.Assigned_Walker,
                Created_on: booking.Created_on,
              });
            }
            return acc;
          }, []);
          res.json(groupedBookings);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Cancel all booking
const cancelall = (req, res, next) => {
  try {
    const bookingIds = req.params.bookingIds.split(",");
    const bookings = req.body;
    if (!Array.isArray(bookingIds)) {
      res
        .status(400)
        .send(
          "Invalid input: bookingIds must be a comma-separated list of values"
        );
      return;
    }
    const updatedBookingIds = bookingIds.join(", ");
    const sql = `UPDATE booking_master INNER JOIN booking_details ON booking_master.bookingId = booking_details.bookingId SET booking_master.isCancelled = "1",
    booking_details.isDeleted = 1 WHERE booking_details.bookingId IN (${updatedBookingIds}) AND booking_details.isDeleted = "0" AND booking_master.isCancelled = "0" AND booking_details.isAccepted = "0"`;
    // console.log(sql);
    connection.query(
      sql,
      [updatedBookingIds],
      async (error, results, fields) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error updating bookings" });
          return;
        } else {
          const numUpdated = results.affectedRows;
          if (numUpdated) {
            for (const booking of bookings) {
              const { bookingId, ownerId, walkerId, date } = booking;

              const ownerQuery = `SELECT * FROM users WHERE id = ?`;
              const ownerValue = [ownerId];
              const ownerRes = await queryPromise(ownerQuery, ownerValue);

              const walkerQuery = `SELECT * FROM users WHERE id = ?`;
              const walkerValue = [walkerId];
              const walkerRes = await queryPromise(walkerQuery, walkerValue);

              const regOwnerId = [ownerRes[0]?.deviceToken];

              const ownerPayload = {
                notification: {
                  title: "Booking Cancelled",
                  body: `Your booking has been Cancelled by Admin for ${date}.`,
                  mutable_content: true,
                  sound: "Tri-tone",
                  image: "",
                },
                data: {
                  url: "",
                  dl: "",
                },
              };

              sendGlobalNotification(
                regOwnerId,
                ownerPayload,
                ownerId,
                walkerId,
                bookingId,
                "owner"
              );

              const regWalkerId = [walkerRes[0]?.deviceToken];

              const walkerPayload = {
                notification: {
                  title: "Booking Cancelled",
                  body: `Your booking has been Cancelled by Admin for ${date}.`,
                  mutable_content: true,
                  sound: "Tri-tone",
                  image: "",
                },
                data: {
                  url: "",
                  dl: "",
                },
              };

              sendGlobalNotification(
                regWalkerId,
                walkerPayload,
                ownerId,
                walkerId,
                bookingId,
                "walker"
              );
            }
          }
        }

        res.status(200).json({
          message: `${results.affectedRows} booking(s) marked as cancelled successfully`,
        });
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// reassign

const reassign = async (req, res) => {
  try {
    const bookingId = req.params.bookingId;
    const modifiedBookingId = bookingId.split(",");
    const { walkerId } = req.body[0];
    const data = req.body;

    // Retrieve old ownerId and walkerId
    const query1 = `SELECT ownerId, walkerId FROM owner_walker_mapping WHERE bookingId IN (?)`;
    const value1 = [modifiedBookingId];
    const walkerGet = await queryPromise(query1, value1);

    const query = `
      UPDATE booking_details
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
      INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
      INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      SET owner_walker_mapping.walkerId = ?
      WHERE booking_details.bookingId IN (?) 
       `;

    const values = [walkerId, modifiedBookingId];

    connection.query(query, values, async (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
      } else {
        if (results.affectedRows > 0) {
          // Handle notifications for each owner and walker pair
          for (const update of data) {
            const { bookingId, walkerId } = update;

            const NewWalkerQuery = `select deviceToken,userType from users where id = ?`;
            const NewWalkerValues = [walkerId];
            const NewwalkerRes = await queryPromise(
              NewWalkerQuery,
              NewWalkerValues
            );

            const NewwalkerId = [NewwalkerRes[0]?.deviceToken];
            const NewwalkerPayload = {
              notification: {
                title: "New Booking Invitation.",
                body: `(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              NewwalkerId,
              NewwalkerPayload,
              update.ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }

          res.json({
            message: `Bookings ${bookingId} updated with id ${walkerId}`,
          });
        } else {
          res.json({
            message: `No rows were updated for bookings ${bookingId}`,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// accepted selected
const acceptall = async (req, res, next) => {
  try {
    const bookingIds = req.params.bookingIds
      .split(",")
      .map((id) => connection.escape(id))
      .join(",");
    const bookings = req.body;

    const sql = `UPDATE booking_details INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId SET booking_details.isAccepted = "1", booking_details.isFulfilled = "0",booking_details.booking_amt = booking_details.subTotal   WHERE booking_details.bookingId IN (${bookingIds}) AND booking_details.isDeleted = "0" AND booking_master.isCancelled = "0" AND booking_details.isAccepted = "0";`;

    connection.query(sql, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          for (const booking of bookings) {
            const { bookingId, ownerId, walkerId, date } = booking;
            const serviceQuery = `SELECT distinct serviceName FROM booking_details WHERE bookingId = ? AND isDeleted = "0"`;
            const serviceValue = [bookingId];
            const serviceRes = await queryPromise(serviceQuery, serviceValue);
            const DateQuery = `SELECT bookingDate FROM booking_details WHERE bookingId = ? AND isDeleted = "0"`;
            const dateValue = [bookingId];
            const dateRes = await queryPromise(DateQuery, dateValue);

            // Aggregate service names and dates
            const serviceName = serviceRes.map((s) => s.serviceName).join(", ");
            const bookingDate = dateRes.map((s) => s.bookingDate).join(", ");

            const checkQuery = `SELECT isEveryWeek FROM booking_master WHERE bookingId = ?`;
            const checkValue = [bookingId];
            const checkRes = await queryPromise(checkQuery, checkValue);

            const isEveryWeek = checkRes[0]?.isEveryWeek;

            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const notificationBody =
              isEveryWeek === "0"
                ? `Your booking has been confirmed by ${walkerRes[0]?.name}. Please check the booking summary for details.`
                : `Your weekly ${serviceName} booking has been confirmed by ${walkerRes[0]?.name}.`;

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Confirmation",
                body: notificationBody,
                mutable_content: true,
                sound: "Tri-tone",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Accepted",
                body: `You have accepted this booking from ${ownerRes[0]?.name} on ${serviceName}, ${bookingDate}.`,
                mutable_content: true,
                sound: "Tri-tone",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
        res.status(200).json({
          message: `${numUpdated} booking(s) marked as accepted successfully`,
        });
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

//  Delete By ID In Pending

const deletePend = async (req, res, next) => {
  try {
    const bookingId = req.params.bookingId;

    const data = req.body;
    const query = `UPDATE booking_details INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId  SET booking_details.isDeleted = "1",booking_master.isCancelled = "1"   WHERE booking_details.bookingId IN (${bookingId}) AND booking_details.isDeleted = "0"  AND booking_master.isCancelled = "0"  AND booking_details.isAccepted = "0";`;
    // console.log(query);

    connection.query(query, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
      }
      res
        .status(200)
        .json({ message: `${results.affectedRows} Booking marked as deleted` });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// GET  By Id

const getPendById = async (req, res, next) => {
  try {
    const bookingId = req.params.bookingId;
    const query = `SELECT booking_details.bookingId AS id,
		(@row_number := @row_number + 1) AS Sr_No,
        ownerid as ownerId,
        walkerid as walkerId,
        ownerInfo.name as Dog_Owner_Detail,
        walkerInfo.name as Assigned_Walker,
		booking_details.serviceName,
		booking_details.dogsid,
		booking_details.bookingDay,
		booking_details.bookingDate AS Date
       FROM notificationapi 
       LEFT JOIN booking_master ON notificationapi.bookingid = booking_master.bookingId 
       LEFT JOIN booking_details ON notificationapi.bookingid = booking_details.bookingId 
       LEFT JOIN users as ownerInfo ON ownerid = ownerInfo.id
       LEFT JOIN users as walkerInfo ON walkerid = walkerInfo.id,
       (SELECT @row_number := 0) as t
       WHERE booking_master.isCancelled = 0 
       AND notificationapi.is_deleted = 0 
       AND notificationapi.title IN ('New Booking Invitation.', 'New Booking Invitation (Re-assigned).')
       AND notificationapi.bookingId = ? order by booking_details.bookingDate asc`;
    const value = [bookingId];
    const results = await queryPromise(query, value);

    // Fetching dogNames for each dogid
    const dogNamesPromises = results.map(async (result) => {
      const dogsidArray = result?.dogsid.split(",");
      return Promise.all(
        dogsidArray?.map(async (id) => {
          const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
          const value1 = [id];
          const dogNameResult = await queryPromise(query1, value1);
          return dogNameResult[0]?.dogName;
        })
      );
    });

    const dogNames = await Promise.all(dogNamesPromises);

    // Adding dogName property to each object in results array
    results.forEach((result, index) => {
      const dogsidArray = result?.dogsid.split(",");
      result.dogsid = dogsidArray;
      result.dogName = dogNames[index];
    });

    res.json(results);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message || "Error fetching users" });
  }
};

// Search by date
const getdatePendById = (req, res, next) => {
  try {
    const { date, year } = req.query;
    const sqlQuery = `SELECT  booking_details.bookingId as id, (@row_number:=@row_number + 1) AS Sr_No, ownerinfo.id as ownerId,walkerinfo.id as walkerId,
  CONCAT(booking_details.bookingDay, " ",  " - ", booking_details.serviceName, ' ', booking_master.bookingType, ' Booking')
  as Booking_detail, ownerinfo.name as Dog_Owner_Detail, walkerinfo.name as Assigned_Walker,booking_details.createdOn as Created_on
  FROM booking_details 
  INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId 
  INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
  INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id, 
  (SELECT @row_number:=0) AS t 
  WHERE booking_details.isDeleted = "0" AND booking_master.isCancelled = "0" and booking_details.isAccepted = "0"  AND MONTH(booking_details.bookingDate) = ?
        AND YEAR(booking_details.bookingDate) = ?`;

    connection.query(sqlQuery, [date, year], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

//  REOCURRING

const getreoccur = async (req, res, next) => {
  try {
    const query = `SELECT 
    booking_details.bookingId as Booking_ID, booking_details.uniqueId as uniqueId,ownerinfo.id as OwnerId,walkerinfo.id as walkerId, ownerinfo.name as Client, booking_details.dogsid as DogId, 
      booking_details.serviceName as Service, Min(booking_details.bookingDate) as Date_Of_Service, 
      GROUP_CONCAT(DISTINCT booking_details.bookingDay) as Booking_Days,walkerinfo.id as WalkerId,
      walkerinfo.name as Current_Dog_Walker,booking_details.booking_discount,booking_master.createdOn as Date_Created FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
      LEFT JOIN ( SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs 
        GROUP BY  id ) AS subquery ON subquery.id = booking_details.dogsid
    WHERE booking_master.isCancelled = 0 
      AND booking_master.isEveryWeek = 1 
      AND booking_details.is_completed = 0 
      AND booking_details.isDeleted = 0
      AND booking_details.isAccepted = 1 
       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
      GROUP BY Booking_ID
    ORDER BY 
      Date_Of_Service asc;`;

    const results = await queryPromise(query);
    if (results.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }

    await Promise.all(
      results.map(async (result) => {
        const dogsidArray = result.DogId.split(",");
        const dogNames = await Promise.all(
          dogsidArray.map(async (id) => {
            const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
            const value1 = [id];
            const dogNameResult = await queryPromise(query1, value1);
            return dogNameResult[0]?.dogName;
          })
        );

        result.dogsid = dogsidArray;
        result.Dog = dogNames;
      })
    );

    res.json(results);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message || "Error fetching users" });
  }
};

// Delete all selected in reoccuring by booking id

const markBookingDeletedreoccur = (req, res, next) => {
  try {
    const bookingIds = req.params.bookingIds.split(",").join(",");
    const data = req.body;
    const sql = `UPDATE booking_details INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId SET isDeleted = "1",booking_master.isCancelled = 1 WHERE booking_details.bookingId IN (${bookingIds}) and booking_master.isCancelled = 0  AND booking_master.isEveryWeek = 1  AND booking_details.is_completed = 0 AND booking_details.isDeleted = 0 and booking_details.isAccepted = 1`;
    // console.log(sql);
    connection.query(sql, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
      }
      res.status(200).json({
        message: `${results.affectedRows} booking(s) marked as deleted `,
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Assign other walker by booking id

const reassignWalker = async (req, res, next) => {
  try {
    const reassignData = req.body;

    for (const item of reassignData) {
      const { bookingId, ownerId, walkerId, startDate } = item;

      const date = new Date().toISOString().slice(0, 19).replace("T", " ");

      const query3 = `SELECT * FROM booking_details WHERE bookingId in (?)`;
      const value3 = [bookingId];
      const [result3] = await queryPromise(query3, value3);

      const query2 = `SELECT * FROM owner_walker_mapping WHERE bookingId = ?`;
      const value2 = [bookingId];
      const [result2] = await queryPromise(query2, value2);
      const OldWalkerIds = result2?.walkerId;

      const time = Math.floor(Date.now() / 1000);

      const dgBookingId = "dg" + time;

      const booking = await queryPromise(
        "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          dgBookingId,
          result3?.userId,
          "normal",
          0,
          result3?.subTotal,
          1,
          startDate,
          startDate,
          time,
        ]
      );

      const updateBookingDetails = await queryPromise(
        "UPDATE booking_details SET bookingId = ?,isAccepted = 0 WHERE bookingId in (?) and bookingDate >= ?",
        [booking.insertId, bookingId, startDate]
      );

      const updateBookingPayments = await queryPromise(
        "UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND bookingStartDate >= ?",
        [booking.insertId, bookingId, startDate]
      );

      const Total = await queryPromise(
        "SELECT sum(subTotal) as count  FROM booking_details where bookingId = ?",
        [bookingId]
      );
      const bookingValue = await queryPromise(
        "UPDATE booking_master SET bookingValue = ? WHERE bookingId = ? ",
        [Total[0].count, bookingId]
      );

      const Total2 = await queryPromise(
        "SELECT sum(subTotal) as count  FROM booking_details where bookingId = ?",
        [booking.insertId]
      );
      const bookingValue2 = await queryPromise(
        "UPDATE booking_master SET bookingValue = ? WHERE bookingId = ? ",
        [Total2[0].count, booking.insertId]
      );

      const results = await queryPromise(
        "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [result3.userId, walkerId, booking.insertId, 1, date, 0, date]
      );

      if (results.affectedRows > 0) {
        const OldWalkerQuery = `select deviceToken,userType from users where id = ?`;
        const OldwalkerValues = [OldWalkerIds];
        const OldWalkerRes = await queryPromise(
          OldWalkerQuery,
          OldwalkerValues
        );

        const NewWalkerQuery = `select deviceToken,userType from users where id = ?`;
        const NewWalkerValues = [walkerId];
        const NewwalkerRes = await queryPromise(
          NewWalkerQuery,
          NewWalkerValues
        );

        const OldwalkerId = [OldWalkerRes[0]?.deviceToken];
        const OldwalkerPayload = {
          notification: {
            title: "Booking Re-assigned",
            body: "Your bookings have been re-assigned by admin.",
            mutable_content: true,
            sound: "Tri-tone",
            image: "",
          },
          data: {
            url: "",
            dl: "",
          },
        };

        sendGlobalNotification(
          OldwalkerId,
          OldwalkerPayload,
          result3.userId,
          OldWalkerIds,
          bookingId,
          "walker"
        );

        // console.log("userid",result3.userId)
        // console.log("OldWalkerIds",OldWalkerIds)

        const NewwalkerId = [NewwalkerRes[0]?.deviceToken];
        const NewwalkerPayload = {
          notification: {
            title: "New Booking Invitation.",
            body: `(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.`,
            mutable_content: true,
            sound: "Tri-tone",
            image: "",
          },
          data: {
            url: "",
            dl: "",
          },
        };

        sendGlobalNotification(
          NewwalkerId,
          NewwalkerPayload,
          result3.userId,
          walkerId,
          booking.insertId,
          "walker"
        );
      }
    }

    res.json({
      message: `Bookings updated successfully`,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

//  GET BY ID REOCCURING
const getReoccurById = async (req, res) => {
  try {
    const bookingId = req.params.bookingId;

    const query = `SELECT 
    booking_details.bookingId as Booking_ID, booking_details.uniqueId as uniqueId,ownerinfo.id as OwnerId, ownerinfo.name as Client, booking_details.dogsid, 
      booking_details.serviceName as Service,  booking_details.bookingDate  as Date_Of_Service, 
    walkerinfo.id as WalkerId,
      walkerinfo.name as Current_Dog_Walker,booking_details.booking_discount,booking_master.createdOn as Date_Created FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
      LEFT JOIN ( SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs 
        GROUP BY  id ) AS subquery ON subquery.id = booking_details.dogsid
    WHERE booking_master.isCancelled = 0 
      AND booking_master.isEveryWeek = 1 
      AND booking_details.is_completed = 0 
      AND booking_details.isDeleted = 0
      AND booking_details.isAccepted = 1
       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
      AND  booking_details.bookingId in (?)
      
    ORDER BY 
   booking_details.bookingDate asc;`;
    const value = [bookingId];
    const results = await queryPromise(query, value);
    if (results.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }
    await Promise.all(
      results.map(async (result) => {
        const dogsidArray = result?.dogsid.split(",");
        const dogNames = await Promise.all(
          dogsidArray?.map(async (id) => {
            const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
            const value1 = [id];
            const dogNameResult = await queryPromise(query1, value1);
            return dogNameResult[0]?.dogName;
          })
        );

        result.dogsid = dogsidArray;
        result.Dog = dogNames;
      })
    );

    res.json(results);
  } catch (error) {
    // Handle errors
    console.error(error);
    res.status(500).json({ message: error?.message || "Error fetching users" });
  }
};

// get api to reassign
const getReoccurByIdReassign = async (req, res) => {
  try {
    const bookingIds = req.params.bookingIds?.split(",");

    const query = `SELECT 
      booking_details.bookingId as Booking_ID, 
      booking_details.uniqueId as uniqueId,
      ownerinfo.id as OwnerId, 
      ownerinfo.name as Client, 
      booking_details.dogsid, 
      booking_details.serviceName as Service, 
      booking_master.bookingStartDate as Date_Of_Service, 
      walkerinfo.id as WalkerId,
      walkerinfo.name as Current_Dog_Walker,
      booking_details.booking_discount,
      booking_master.createdOn as Date_Created 
    FROM 
      booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
      LEFT JOIN (
        SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id
      ) AS subquery ON subquery.id = booking_details.dogsid
    WHERE 
      booking_master.isCancelled = 0 
      AND booking_master.isEveryWeek = 1 
      AND booking_details.is_completed = 0 
      AND booking_details.isDeleted = 0
      AND booking_details.isAccepted = 1
       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
      AND booking_details.bookingId IN (?)
    GROUP BY 
      Booking_ID
    ORDER BY 
      booking_details.createdOn DESC;`;

    const value = [bookingIds];
    const results = await queryPromise(query, value);

    if (results.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }

    await Promise.all(
      results.map(async (result) => {
        const dogsidArray = result.dogsid.split(",");

        const dogNames = await Promise.all(
          dogsidArray.map(async (id) => {
            const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
            const value1 = [id];
            const dogNameResult = await queryPromise(query1, value1);
            return dogNameResult[0]?.dogName;
          })
        );

        result.dogsid = dogsidArray;
        result.Dog = dogNames;
      })
    );

    res.json(results);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message || "Error fetching users" });
  }
};

// delete by uniqueId
const deleteReoccurById = async (req, res, next) => {
  try {
    const data = req.body;
    const uniqueId = req.params.uniqueId;
    const query = `UPDATE booking_details INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId SET isDeleted = "1" WHERE booking_details.uniqueId IN (${uniqueId}) and booking_master.isCancelled = 0  AND booking_master.isEveryWeek = 1  AND booking_details.is_completed = 0 AND booking_details.isDeleted =0 and booking_details.isAccepted = 1`;
    // console.log(query);
    // get bookingId by uniqueId
    const BookingUpdate = `select bookingId from booking_details where uniqueId IN (${uniqueId})`;
    const BookingValue = [uniqueId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    connection.query(query, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          await bookingValueUpdation(updatedValue);
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
      }

      res.status(200).json({
        message: `${results.affectedRows} booking(s) marked as deleted successfully`,
      });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// reassign by uniqueId

const reassignWalkerss = async (req, res, next) => {
  try {
    const reassignData = req.body;

    for (const item of reassignData) {
      const { uniqueId, bookingId, walkerId } = item;

      const date = new Date().toISOString().slice(0, 19).replace("T", " ");

      // const query1 = `SELECT bookingId FROM booking_details WHERE uniqueId in (?)`;
      // const value1 = [bookingId];
      // const [result1] = await queryPromise(query1, value1);

      const query3 = `SELECT * FROM booking_details WHERE uniqueId in (?)`;
      const value3 = [uniqueId];
      const [result3] = await queryPromise(query3, value3);

      const query2 = `SELECT * FROM owner_walker_mapping WHERE bookingId = ?`;
      const value2 = [bookingId];
      const [result2] = await queryPromise(query2, value2);
      const OldWalkerIds = result2?.walkerId;

      const time = Math.floor(Date.now() / 1000);

      const dgBookingId = "dg" + time;

      const booking = await queryPromise(
        "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          dgBookingId,
          result3?.userId,
          "normal",
          0,
          result3?.subTotal,
          1,
          result3?.bookingDate,
          result3?.bookingDate,
          time,
        ]
      );

      const insertData = {
        userId: result3?.userId,
        bookingId: booking?.insertId,
        serviceId: result3.serviceId,
        serviceName: result3?.serviceName,
        rate: result3?.rate,
        numOfDogs: result3?.numOfDogs,
        dogsid: result3?.dogsid,
        subTotal: result3?.subTotal,
        bookingDate: result3?.bookingDate,
        bookingDay: result3?.bookingDay,
        pickup: result3?.pickup,
        dropOff: result3?.dropOff,
        createdOn: result3?.createdOn,
      };

      const insertBooking = await queryPromise(
        "INSERT INTO booking_details SET ?",
        insertData
      );

      const updateBookingPayments = await queryPromise(
        "UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND bookingStartDate = ?",
        [booking.insertId, bookingId, result3?.bookingDate]
      );
      const results = await queryPromise(
        "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [result3.userId, walkerId, booking.insertId, 1, date, 0, date]
      );

      const updateBooking = await queryPromise(
        "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId in (?)",
        [uniqueId]
      );

      if (results.affectedRows > 0) {
        const OldWalkerQuery = `select deviceToken,userType from users where id = ?`;
        const OldwalkerValues = [OldWalkerIds];
        const OldWalkerRes = await queryPromise(
          OldWalkerQuery,
          OldwalkerValues
        );

        const NewWalkerQuery = `select deviceToken,userType from users where id = ?`;
        const NewWalkerValues = [walkerId];
        const NewwalkerRes = await queryPromise(
          NewWalkerQuery,
          NewWalkerValues
        );

        const OldwalkerId = [OldWalkerRes[0]?.deviceToken];
        const OldwalkerPayload = {
          notification: {
            title: "Booking Re-assigned",
            body: "Your bookings have been re-assigned by admin.",
            mutable_content: true,
            sound: "Tri-tone",
            image: "",
          },
          data: {
            url: "",
            dl: "",
          },
        };

        sendGlobalNotification(
          OldwalkerId,
          OldwalkerPayload,
          result3.userId,
          OldWalkerIds,
          bookingId,
          "walker"
        );

        // console.log("userid",result3.userId)
        // console.log("OldWalkerIds",OldWalkerIds)

        const NewwalkerId = [NewwalkerRes[0]?.deviceToken];
        const NewwalkerPayload = {
          notification: {
            title: "New Booking Invitation.",
            body: `(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.`,
            mutable_content: true,
            sound: "Tri-tone",
            image: "",
          },
          data: {
            url: "",
            dl: "",
          },
        };

        sendGlobalNotification(
          NewwalkerId,
          NewwalkerPayload,
          result3.userId,
          walkerId,
          booking.insertId,
          "walker"
        );

        // const OldWalkerQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
        // const OldwalkerValues = [OldWalkerId];
        // const OldWalkerRes = await queryPromise(
        //   OldWalkerQuery,
        //   OldwalkerValues
        // );

        // const NewWalkerQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
        // const NewWalkerValues = [walkerId];
        // const NewwalkerRes = await queryPromise(
        //   NewWalkerQuery,
        //   NewWalkerValues
        // );

        // const NewwalkerPaylod = {
        //   title: "New Booking Invitation.",
        //   body: "(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.",
        //   image: "",
        //   sound: "",
        //   mutable_content: "",
        // };

        // const OldWalkerPayload = {
        //   title: "Booking Re-assigned.",
        //   body: "Your bookings have been re-assigned by admin.",
        //   image: "",
        //   sound: "",
        //   mutable_content: "",
        // };

        // await notificationHelper(
        //   OldWalkerPayload,
        //   [OldWalkerRes[0]?.deviceToken],
        //   result3.userId,
        //   OldWalkerId,
        //   bookingId,
        //   "owner"
        // );

        // await notificationHelper(
        //   NewwalkerPaylod,
        //   [NewwalkerRes[0]?.deviceToken],
        //   result3.userId,
        //   walkerId,
        //   booking.insertId,
        //   "walker"
        // );
      }
    }

    res.json({
      message: `Bookings updated successfully`,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

// update ServiceName id and date
const updateReoccurById = (req, res, next) => {
  try {
    const uniqueId = req.params.uniqueId;
    const newServiceName = req.body.Service;

    const query = ` UPDATE booking_details inner join booking_master on booking_details.bookingId = booking_master.bookingId
  SET serviceName = '${newServiceName}' WHERE booking_details.uniqueId = ${uniqueId} AND booking_master.isCancelled = 0 
    AND booking_master.isEveryWeek = 1 
    AND booking_details.is_completed = 0
    AND booking_details.isDeleted =0 and booking_details.isAccepted = 1`;
    // console.log(query);
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
      } else if (results.affectedRows === 0) {
        res.status(404).json({
          message: `Booking with uniqueId ${uniqueId}  not found`,
        });
      } else {
        res.json({
          message: `Booking with uniqueId ${uniqueId} updated successfully`,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// UPDATE DISCOUNT
const updateDiscountById = async (req, res, next) => {
  try {
    const data = req.body;
    const discountInfo = await discountCalculator(data, data?.uniqueId);
    const { uniqueId, discount, discount_type, rate, bookingId, Subtotal } =
      discountInfo[0];
    const query = ` UPDATE booking_details inner join booking_master on booking_details.bookingId = booking_master.bookingId
  SET booking_details.booking_discount = ${discount}, booking_details.discount_type = '${discount_type}' ,booking_details.subTotal = ${Subtotal} WHERE uniqueId = ${uniqueId} AND booking_master.isCancelled = 0 
    AND booking_master.isEveryWeek = 1 
    AND booking_details.is_completed = 0
    AND booking_details.isDeleted =0 and booking_details.isAccepted = 1`;

    connection.query(query, async (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
      } else if (results.affectedRows === 0) {
        res.status(404).json({
          message: `Booking with uniqueId ${uniqueId}  not found`,
        });
      } else {
        const fetchSubTotal = await subTotalCalculator(discountInfo);
        if (fetchSubTotal) {
          res.json({
            message: `Booking with uniqueId ${uniqueId} discount updated successfully`,
          });
        } else {
          res.json({
            message: `Booking with uniqueId ${uniqueId} discount not updated completely`,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// edit get by id

const getreoccurEdit = async (req, res, next) => {
  try {
    const bookingId = req.params.bookingId;
    const query = `SELECT 
    booking_details.bookingId as Booking_ID, booking_details.uniqueId as uniqueId, ownerinfo.id as ownerId, ownerinfo.name as Client, booking_details.dogsid, 
      booking_details.serviceName as Service, booking_details.bookingDate as Date_Of_Service, 
      booking_details.bookingDay as Booking_Days,
      walkerinfo.name as Current_Dog_Walker, booking_details.booking_discount, booking_master.createdOn as Date_Created 
      FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
      LEFT JOIN ( SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs 
        GROUP BY  id ) AS subquery ON subquery.id = booking_details.dogsid
    WHERE booking_master.isCancelled = 0 
      AND booking_master.isEveryWeek = 1 
      AND booking_details.is_completed = 0 
      AND booking_details.isDeleted = 0
      AND doginfo.isDeleted = 0
      AND doginfo.is_dead = 0
      AND booking_details.isAccepted = 1
      AND booking_details.bookingId = ${bookingId}
    GROUP BY booking_details.bookingDay, booking_details.serviceName
    ORDER BY booking_details.createdOn DESC;`;

    const value = [bookingId];
    const results = await queryPromise(query, value);

    if (results.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }

    await Promise.all(
      results.map(async (result) => {
        const dogsidArray = result.dogsid?.split(",");

        const dogNames = await Promise.all(
          dogsidArray.map(async (id) => {
            const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
            const value1 = [id];
            const dogNameResult = await queryPromise(query1, value1);
            return dogNameResult[0].dogName;
          })
        );

        result.dogsid = dogsidArray;
        result.Dog = dogNames;
      })
    );

    res.json(results);
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

const getreoccurUnique = async (req, res, next) => {
  try {
    const uniqueIds = req.params.uniqueId.split(",");
    // console.log(uniqueIds)
    const resultsArray = [];
    for (const uniqueId of uniqueIds) {
      const query = `SELECT 
    booking_details.bookingId as Booking_ID, booking_details.uniqueId as uniqueId,ownerinfo.id as ownerId, ownerinfo.name as Client, booking_details.dogsid, 
      booking_details.serviceName as Service, booking_details.bookingDate as Date_Of_Service, 
      booking_details.bookingDay as Booking_Days,
      walkerinfo.name as Current_Dog_Walker,booking_details.booking_discount,booking_master.createdOn as Date_Created FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
      LEFT JOIN ( SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs 
        GROUP BY  id ) AS subquery ON subquery.id = booking_details.dogsid
    WHERE booking_master.isCancelled = 0 
      AND booking_master.isEveryWeek = 1 
      AND booking_details.is_completed = 0 
      AND booking_details.isDeleted =0
      and booking_details.isAccepted = 1
       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
     and booking_details.uniqueId in (?)
     group by booking_details.bookingDay
    ORDER BY 
      booking_details.createdOn DESC;  `;
      const value = [uniqueId];
      const results = await queryPromise(query, value);
      resultsArray.push(...results);
    }

    if (resultsArray.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }
    for (const result of resultsArray) {
      const dogsidArray = result?.dogsid?.split(",");
      const dogNames = await Promise.all(
        dogsidArray?.map(async (id) => {
          const query1 = `SELECT dogName FROM dogs WHERE id = ?`;
          const value1 = [id];
          const dogNameResult = await queryPromise(query1, value1);
          return dogNameResult[0]?.dogName;
        })
      );

      result.dogsid = dogsidArray;
      result.Dog = dogNames;
    }

    res.json(resultsArray);
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Delete by id and date
const deleteReoccurByIdDate = async (req, res, next) => {
  try {
    const bookings = req.body;

    for (const booking of bookings) {
      const { bookingId, bookingDay, serviceName } = booking;

      const query = `UPDATE booking_details 
                     INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
                     SET isDeleted = "1" 
                     WHERE booking_details.bookingId = ? 
                       AND booking_master.isCancelled = 0  
                       AND booking_master.isEveryWeek = 1  
                       AND booking_details.is_completed = 0 
                       AND booking_details.isAccepted = 1 
                       AND booking_details.isDeleted = 0
                       AND booking_details.bookingDay = ?
                        AND booking_details.serviceName = ?`;

      connection.query(
        query,
        [bookingId, bookingDay, serviceName],
        (error, results) => {
          if (error) {
            console.error(error);
            return res.status(500).json({ message: "Error updating booking" });
          }
          if (results.affectedRows === 0) {
            // Note: This might prematurely send a response. See the discussion below.
            return res.status(404).json({
              message: `Booking with bookingId ${bookingId} and bookingDay ${bookingDay} not found`,
            });
          }
        }
      );
    }

    res.json({
      message: `Bookings updated successfully.`,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

// reassign by date and id

const walkerAssign = async (req, res, next) => {
  try {
    const data = req.body;

    const bookingIds = data?.map((item) => item.bookingId)?.join(",");
    const walkerIds = data?.map((item) => item.walkerId)?.join(",");

    const date = new Date().toISOString().slice(0, 19).replace("T", " ");
    const discountInfo = await discountCalculator(data, bookingIds);

    const multiQuery = discountInfo?.map(async (info) => {
      const query1 = `SELECT bookingId FROM booking_details WHERE uniqueId = ?`;
      const value1 = [info?.uniqueId];
      const [result1] = await queryPromise(query1, value1);

      const query3 = `SELECT * FROM booking_details WHERE uniqueId = ?`;
      const value3 = [info?.uniqueId];
      const [result3] = await queryPromise(query3, value3);

      const query2 = `SELECT * FROM owner_walker_mapping WHERE bookingId = ?`;
      const value2 = [result1?.bookingId];
      const [result2] = await queryPromise(query2, value2);

      // bookingDay
      const bookingDay = result3.bookingDay.toLowerCase();
      const nextBookingDate = getNextOccurrenceDate(info?.date, bookingDay);

      const time = Math.floor(Date.now() / 1000);

      const dgBookingId = "dg" + time;

      const booking = await queryPromise(
        "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          dgBookingId,
          result3.userId,
          "normal",
          0,
          info?.Subtotal,
          1,
          info?.date,
          nextBookingDate,
          time,
        ]
      );

      // serviceId

      const insertData = {
        userId: result3.userId,
        bookingId: booking.insertId,
        serviceId: info?.serviceId,
        serviceName: info?.serviceName,
        rate: result3.rate,
        numOfDogs: result3.numOfDogs,
        dogsid: result3.dogsid,
        subTotal: info?.Subtotal,
        bookingDate: nextBookingDate.slice(0, 10),
        bookingDay: result3.bookingDay,
        pickup: result3.pickup,
        dropOff: result3.dropOff,
        isFulfilled: result3.isFulfilled,
        isDeleted: 0,
        createdOn: result3.createdOn,
        is_completed: 0,
        booking_discount: info?.discount,
        discount_type: info?.discount_type,
      };

      const insertBooking = await queryPromise(
        "INSERT INTO booking_details SET ?",
        insertData
      );

      const updateBookingPayments = await queryPromise(
        "UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND bookingStartDate >= ?",
        [booking.insertId, result1?.bookingId, result3?.bookingDate]
      );

      const acceptBooking = await queryPromise(
        "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [result3.userId, info?.walkerId, booking.insertId, 1, date, 0, date]
      );
      const newWalkersId = info?.walkerId;

      const updateBooking = await queryPromise(
        "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
        [info?.uniqueId]
      );

      return {
        bookingId: booking.insertId,
        walkerId: result2.walkerId,
        userId: result3.userId,
        oldBookingid: result1.bookingId,
        newWalkerID: newWalkersId,
      };
    });
    const old_walker_values = await Promise.all(multiQuery);

    const allRowsAffectedOne = old_walker_values.every(
      (result) => result?.bookingId
    );

    if (allRowsAffectedOne) {
      const fetchSubTotal = await subTotalCalculator(discountInfo);

      if (fetchSubTotal) {
        old_walker_values.forEach(async (result) => {
          const old_values = result.walkerId;
          const newBookingid = result.bookingId;
          const ownerId = result.userId;
          const oldBookingid = result.oldBookingid;
          const newWalkerId = result.newWalkerID;

          const infoValues = result.walkerId;
          // notification
          const OldWalkerQuery = `select deviceToken,userType from users where id = ?`;
          const OldwalkerValues = [old_values];
          const OldWalkerRes = await queryPromise(
            OldWalkerQuery,
            OldwalkerValues
          );

          const NewWalkerQuery = `select deviceToken,userType from users where id = ?`;
          const NewWalkerValues = [newWalkerId];
          const NewwalkerRes = await queryPromise(
            NewWalkerQuery,
            NewWalkerValues
          );

          const OldwalkerId = [OldWalkerRes[0]?.deviceToken];
          const OldwalkerPayload = {
            notification: {
              title: "Booking Re-assigned",
              body: "Your bookings have been re-assigned by admin.",
              mutable_content: true,
              sound: "Tri-tone",
              image: "",
            },
            data: {
              url: "",
              dl: "",
            },
          };

          sendGlobalNotification(
            OldwalkerId,
            OldwalkerPayload,
            ownerId,
            old_values,
            oldBookingid,
            "walker"
          );

          const NewwalkerId = [NewwalkerRes[0]?.deviceToken];
          const NewwalkerPayload = {
            notification: {
              title: "New Booking Invitation.",
              body: `(Re-assigned) You have been re-assigned a new booking by Admin. Please check the details & confirm.`,
              mutable_content: true,
              sound: "Tri-tone",
              image: "",
            },
            data: {
              url: "",
              dl: "",
            },
          };

          sendGlobalNotification(
            NewwalkerId,
            NewwalkerPayload,
            ownerId,
            newWalkerId,
            newBookingid,
            "walker"
          );
        });

        res.json({
          message: `Bookings ${bookingIds} updated with id ${walkerIds}`,
        });
      } else {
        res.json({
          message: `Couldn't update bookings in booking_master`,
        });
      }
    } else {
      res.json({
        message: `No rows were updated for bookings ${bookingIds}`,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error?.message });
  }
};

function getNextOccurrenceDate(startDate, targetDay) {
  const daysOfWeek = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const startDay = new Date(startDate);
  const targetIndex = daysOfWeek.indexOf(targetDay.toLowerCase());
  const currentDayIndex = startDay.getDay();
  const daysToAdd =
    targetIndex - currentDayIndex + (targetIndex < currentDayIndex ? 7 : 0);
  const nextOccurrence = new Date(startDay);
  nextOccurrence.setDate(startDay.getDate() + daysToAdd);
  return nextOccurrence.toISOString().slice(0, 19).replace("T", " ");
}

// Reoccuring date
const getdateReoccurById = (req, res, next) => {
  try {
    const { date, year } = req.query;
    const sqlQuery = ` SELECT 
            booking_details.uniqueId as Booking_ID, 
            
              ownerinfo.name as Client, 
              doginfo.dogName as Dog, 
              booking_details.serviceName as Service, 
              booking_details.bookingDate as Date_Of_Service, 
              booking_details.bookingDay as Booking_Days,
              walkerinfo.name as Current_Dog_Walker, 
              booking_master.discount_type,
              booking_master.createdOn as Date_Created 
            FROM 
              booking_details 
              INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
              INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
              INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
              INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
              INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
              LEFT JOIN (
                SELECT 
                  id, 
                  GROUP_CONCAT(dogName) as dogsname 
                FROM 
                  dogs 
                GROUP BY 
                  id
              ) AS subquery ON subquery.id = booking_details.dogsid
            WHERE 
              booking_master.isCancelled = 0 
              AND booking_master.isEveryWeek = 1 
              AND booking_details.is_completed = 0 
              AND booking_details.isDeleted =0
              and booking_details.isAccepted = 1
               AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
               AND MONTH(booking_details.bookingDate) = ?
    AND YEAR(booking_details.bookingDate) = ?
            GROUP BY 
              booking_master.bookingId 
            ORDER BY 
              booking_details.createdOn DESC`;

    connection.query(sqlQuery, [date, year], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// INCOMPLETED BOOKING

const allincompbookings = (req, res, next) => {
  try {
    connection.query(
      `SELECT booking_details.uniqueId as id, booking_details.bookingId as bookingId,ownerinfo.id AS ownerId,walkerinfo.id as walkerId,
                CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail, 
                ownerinfo.name as Dog_Owner_Detail, 
                walkerinfo.name as Dog_Walker_Detail,
                booking_details.subTotal as Booking_Amount
                FROM booking_details 
                INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId 
                INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
                INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
                INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
                WHERE booking_details.isDeleted = 0 AND booking_details.is_completed = 0 and booking_details.isAccepted = 1 and booking_details.bookingDate <= current_date()
ORDER BY booking_details.bookingDate ASC`,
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
// Marked selected incompleted as completed

const markIncomAsCompl = async (req, res, next) => {
  try {
    const data = req.body;
    const bookingIds = req.params.bookingIds.split(",");

    const query11 = `
      SELECT uniqueId, subTotal FROM booking_details WHERE uniqueId IN (${bookingIds.join(
        ","
      )})
    `;
    const bookingDetails11 = await queryPromise(query11);

    const bookingDetailsMap = bookingDetails11.reduce((acc, curr) => {
      acc[curr.uniqueId] = curr.subTotal;
      return acc;
    }, {});

    let caseStatement = "booking_amt = CASE uniqueId ";
    bookingIds.forEach((id) => {
      caseStatement += `WHEN ${id} THEN ${bookingDetailsMap[id]} `;
    });
    caseStatement += "END";

    const sql = `
      UPDATE booking_details 
      SET is_completed = "1", ${caseStatement} 
      WHERE uniqueId IN (${bookingIds.join(",")}) 
      AND isDeleted = 0 
      AND is_completed = 0 
      AND isAccepted = 1
    `;

    connection.query(sql, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating bookings" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Completed",
                body: `Your booking walk has been completed by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Completed",
                body: `Your booking walk has been completed by Admin for ${date}`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
        }
        res.status(200).json({
          message: `${results.affectedRows} booking(s) marked as completed successfully`,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// delete by id
const deleteIncBooking = async (req, res, next) => {
  try {
    const bookingId = req.params.bookingId;
    const data = req.body;
    const query = `UPDATE booking_details SET isDeleted = "1" WHERE uniqueId = ${bookingId}  and  booking_details.isDeleted = 0 AND booking_details.is_completed = 0
  and booking_details.isAccepted = 1`;
    // console.log(query)
    // get bookingId by uniqueId
    const BookingUpdate = `select bookingId from booking_details where uniqueId IN (${bookingId})`;
    const BookingValue = [bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);
    connection.query(query, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          await bookingValueUpdation(updatedValue);
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
          res
            .status(200)
            .json({ message: "Booking marked as completed successfully" });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// update incomplete by id

const updateIncBookingById = async (req, res, next) => {
  try {
    const { newAmount, uniqueId } = req.body;
    const query = ` UPDATE booking_details SET subTotal = ?
  WHERE uniqueId = ?  and  booking_details.isDeleted = 0 AND booking_details.is_completed = 0 and booking_details.isAccepted = 1`;
    values = [newAmount, uniqueId];
    const results = await queryPromise(query, values);

    const findBookingId = `select distinct bookingId from booking_details where uniqueId = ?`;
    const valueBookingId = [uniqueId];
    const BookingId = await queryPromise(findBookingId, valueBookingId);

    const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0 ;`;
    const total = BookingId[0]?.bookingId;
    const sumSubtotal = await queryPromise(sumSubTotal, total);
    // console.log(sumSubtotal[0].sum)
    const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
    const BookingValue = [sumSubtotal[0].sum, BookingId[0]?.bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    if (updatedValue?.length === 0) {
      console.error();
      res.status(500).send("Error updating booking");
    } else if (updatedValue[0]?.affectedRows === 0) {
      res
        .status(404)
        .json({ message: `Booking with bookingId ${uniqueId} not found` });
    } else {
      res.json({
        message: `Booking with bookingId ${uniqueId} updated successfully`,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(error.message);
  }
};

// added date and time
// search-inc

const getdateIncomById = (req, res, next) => {
  try {
    const { year, month } = req.query;

    // Check if year and month are provided
    if (!year || !month) {
      res
        .status(400)
        .json({ message: "Year and month are required query parameters." });
      return;
    }

    const sqlQuery = `
      SELECT
        booking_details.uniqueId as id,
        CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail,
        ownerinfo.name as Dog_Owner_Detail,
        walkerinfo.name as Dog_Walker_Detail,
        booking_details.subTotal as Booking_Amount
      FROM
        booking_details
        INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
        INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
        INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
        INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
  
      WHERE
        booking_details.isDeleted = 0
        AND booking_details.is_completed = 0
        AND booking_details.isAccepted = 1
        AND YEAR(booking_details.bookingDate) = ?
        AND MONTH(booking_details.bookingDate) = ?
      ORDER BY
        booking_details.bookingDate ASC`;

    connection.query(sqlQuery, [year, month], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// const allcompbookings = (req, res, next) => {
//   try {
//     const currentDate = new Date();
//     const currentMonth = currentDate.getMonth() + 1;  // JavaScript months are zero-based (0 = January)
//     const currentYear = currentDate.getFullYear();
//     connection.query(
//   `SELECT bd.uniqueId as id, bd.bookingId as bookingId, owm.id AS ownerId,owm.id as walkerId,
//    CONCAT(bd.bookingDate, " ", bd.serviceName, " Service") as Booking_detail,
//    own.name as Dog_Owner_Detail,
//   walk.name as Dog_Walker_Detail,
//    CAST(bd.rate AS DECIMAL(10, 2)) as amount ,
//    2 AS Payment_Status
// FROM
//   booking_details bd
// JOIN
//   owner_walker_mapping owm ON owm.bookingId = bd.bookingId
// JOIN
//   users own ON own.id = owm.ownerId
// JOIN
//   users walk ON walk.id = owm.walkerId
// WHERE
//   MONTH(CONVERT_TZ(bd.bookingDate, @@session.time_zone, 'Europe/London')) = ?
//   AND YEAR(CONVERT_TZ(bd.bookingDate, @@session.time_zone, 'Europe/London')) = ?
//   AND bd.isDeleted = 0
//   AND bd.is_completed = 1
// ORDER BY
//   CONVERT_TZ(bd.bookingDate, @@session.time_zone, 'Europe/London') ASC
//       `, [currentMonth, currentYear],
//       (error, results) => {
//         if (error) {
//           console.error(error);
//           res.status(500).json({ message: "Error fetching users" });
//         } else {
//           res.json(results);
//         }
//       }
//     );
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };

const allcompbookings = (req, res, next) => {
  try {
    connection.query(
      `SELECT booking_details.uniqueId as id, booking_details.bookingId as bookingId,ownerinfo.id AS ownerId,walkerinfo.id as walkerId,
      CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail, 
      ownerinfo.name as Dog_Owner_Detail, 
      walkerinfo.name as Dog_Walker_Detail,
      booking_details.subTotal as amount , booking_payments.paymentStatus as Payment_Status
      FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
      inner JOIN booking_payments ON booking_payments.bookingId = booking_details.bookingId 
      WHERE booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND isFulfilled = 0 and booking_details.isAccepted = 1 GROUP BY id
 ORDER BY booking_details.bookingDate ASC `,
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

// Delete by id
const deleteComBooking = async (req, res, next) => {
  try {
    const bookingId = req.params.bookingId;
    const data = req.body;
    const query = `UPDATE booking_details SET isDeleted = "1" WHERE uniqueId = ${bookingId} and booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND isFulfilled = 0 and booking_details.isAccepted = 1`;
    // console.log(query);
    const BookingUpdate = `select bookingId from booking_details where uniqueId IN (${bookingId})`;
    const BookingValue = [bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    connection.query(query, async (error, results, fields) => {
      if (error) {
        console.error(error);
        res.status(500).json({ message: "Error updating booking" });
        return;
      } else {
        const numUpdated = results.affectedRows;
        if (numUpdated) {
          await bookingValueUpdation(updatedValue);
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId, // Pass bookingIdList here
              "walker"
            );
          }
          res.status(200).json({
            message: `${results.affectedRows} Booking marked as completed successfully`,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// UPdate by id
const updateComBookingById = async (req, res, next) => {
  try {
    const { newAmount, uniqueId } = req.body;
    const query = ` UPDATE booking_details
  SET subTotal = ?,booking_amt = ?  WHERE uniqueId = ? and booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND isFulfilled = 0 and booking_details.isAccepted = 1`;
    values = [newAmount, newAmount, uniqueId];
    const results = await queryPromise(query, values);

    const findBookingId = `select distinct bookingId from booking_details where uniqueId = ?`;
    const valueBookingId = [uniqueId];
    const BookingId = await queryPromise(findBookingId, valueBookingId);

    const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0;`;
    const total = BookingId[0]?.bookingId;
    const sumSubtotal = await queryPromise(sumSubTotal, total);
    // console.log(sumSubtotal[0].sum)
    const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
    const BookingValue = [sumSubtotal[0].sum, BookingId[0]?.bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    if (updatedValue?.length === 0) {
      console.error();
      res.status(500).send("Error updating booking");
    } else if (updatedValue[0]?.affectedRows === 0) {
      res
        .status(404)
        .json({ message: `Booking with bookingId ${uniqueId} not found` });
    } else {
      res.json({
        message: `Booking with bookingId ${uniqueId} updated successfully`,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(error.message);
  }
};
// COMPLETE SEARCH BY DATE
const getdateComById = (req, res, next) => {
  try {
    const { year, month } = req.query;
    const sqlQuery = `SELECT booking_details.uniqueId as id, 
  CONCAT(booking_details.bookingDate, " ", booking_details.serviceName, " Service") as Booking_detail, 
  ownerinfo.name as Dog_Owner_Detail, 
  walkerinfo.name as Dog_Walker_Detail,
  booking_details.subTotal as amount ,  booking_payments.paymentStatus as Payment_Status
  FROM booking_details 
  INNER JOIN booking_master ON booking_master.bookingId= booking_details.bookingId 
  INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
  INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
  INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
  inner JOIN booking_payments ON booking_payments.bookingId = booking_master.bookingId 
  WHERE booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND isFulfilled = 0 
  and booking_details.isAccepted = 1
  AND YEAR(booking_details.bookingDate) = ?
  AND MONTH(booking_details.bookingDate) = ?
  GROUP BY id
  ORDER BY booking_details.bookingDate ASC`;

    connection.query(sqlQuery, [year, month], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

//  SUBMIT-COMPLETED
const getsubcom = (req, res, next) => {
  try {
    connection.query(
      `SELECT GROUP_CONCAT(booking_details.uniqueId) as id,
      booking_details.bookingId as bookingId,
      GROUP_CONCAT(booking_details.bookingDate) as Dates,
      CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName) as Booking_detail,
      ownerinfo.id as ownerId,
      ownerinfo.name as Client,
      GROUP_CONCAT(DISTINCT doginfo.dogName) as Dogs,
      COUNT(*) as totalbookings,
      SUM(booking_details.subTotal) as bookingAMT
FROM booking_details
INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
INNER JOIN dogs as doginfo ON FIND_IN_SET(doginfo.id, booking_details.dogsid)
WHERE 
   booking_details.isDeleted = 0 
   AND booking_details.is_completed = 1 
   AND booking_details.isFulfilled = 0 
   AND booking_details.isAccepted = 1
   AND booking_master.isCancelled = 0
   AND doginfo.isDeleted = 0
   AND doginfo.is_dead = 0
GROUP BY owner_walker_mapping.ownerId 
ORDER BY booking_details.bookingDate ASC;`,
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

//  get by id
const getsubcomById = (req, res, next) => {
  try {
    const { year, month, ownerId } = req.query;

    // Parameter validation
    if (!year || !month || !ownerId) {
      return res.status(400).json({ message: "Missing required parameters" });
    }

    const query = `
      SELECT
        booking_details.bookingId AS bookId,
        booking_details.uniqueId,
        CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName) AS Booking_detail,
        ownerinfo.name AS Owner,
        walkerinfo.name AS walker,
        booking_details.subTotal AS amount,
        booking_payments.paymentStatus AS Payment_Status
      FROM
        booking_details
        INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
        INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
        INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
        INNER JOIN users AS walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
        INNER JOIN dogs AS doginfo ON booking_details.dogsid = doginfo.id
        LEFT JOIN booking_payments ON booking_payments.bookingId = booking_details.bookingId
        LEFT JOIN (
          SELECT id, GROUP_CONCAT(dogName) AS dogsname FROM dogs GROUP BY id
        ) AS subquery ON subquery.id = booking_details.dogsid
      WHERE
        booking_details.userId = ?
        AND booking_details.isDeleted = 0
        AND booking_details.is_completed = 1
        AND booking_details.isFulfilled = 0
        AND booking_details.isAccepted = 1
        AND booking_master.isCancelled = 0
         AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
        AND YEAR(booking_details.bookingDate) = ?
        AND MONTH(booking_details.bookingDate) = ?
        group by uniqueId`;

    connection.query(query, [ownerId, year, month], (error, results) => {
      if (error) {
        console.error("SQL Error:", error);
        return res
          .status(500)
          .json({ message: "Error fetching booking details" });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    console.error("Exception:", error);
    res.status(500).json({ message: error?.message });
  }
};

//  delete by id and date

const delSubByIdDate = (req, res) => {
  try {
    const uniqueId = req.params.uniqueId;
    const data = req.body;
    connection.query(
      'UPDATE booking_details SET isDeleted = "1" WHERE uniqueId = ? and booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND booking_details.isFulfilled = 0 and booking_details.isAccepted = 1 ',
      [uniqueId],
      async (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error updating booking" });
        } else if (results.affectedRows === 0) {
          res.status(404).json({
            message: `Booking with uniqueId ${uniqueId}  not found`,
          });
        } else {
          for (const update of data) {
            const { bookingId, ownerId, walkerId, date } = update;
            const ownerQuery = `SELECT * FROM users WHERE id = ?`;
            const ownerValue = [ownerId];
            const ownerRes = await queryPromise(ownerQuery, ownerValue);

            const walkerQuery = `SELECT * FROM users WHERE id = ?`;
            const walkerValue = [walkerId];
            const walkerRes = await queryPromise(walkerQuery, walkerValue);

            const regOwnerId = [ownerRes[0]?.deviceToken];

            const ownerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regOwnerId,
              ownerPayload,
              ownerId,
              walkerId,
              bookingId,
              "owner"
            );

            const regWalkerId = [walkerRes[0]?.deviceToken];

            const walkerPayload = {
              notification: {
                title: "Booking Cancelled",
                body: `Your booking has been Cancelled by Admin for ${date}.`,
                mutable_content: true,
                sound: "Tri-tone",
                image: "",
              },
              data: {
                url: "",
                dl: "",
              },
            };

            sendGlobalNotification(
              regWalkerId,
              walkerPayload,
              ownerId,
              walkerId,
              bookingId,
              "walker"
            );
          }
          res.json({
            message: `Booking with uniqueId ${uniqueId} deleted successfully`,
          });
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// update amount by id and date
const amountbydate = async (req, res, next) => {
  try {
    const { newAmount, uniqueId } = req.body;
    const query = `  UPDATE booking_details
    SET subTotal = ? WHERE uniqueId = ? and booking_details.isDeleted = 0 AND booking_details.is_completed = 1 AND booking_details.isFulfilled = 0 and booking_details.isAccepted = 1`;
    values = [newAmount, uniqueId];
    const results = await queryPromise(query, values);

    const findBookingId = `select distinct bookingId from booking_details where uniqueId = ?`;
    const valueBookingId = [uniqueId];
    const BookingId = await queryPromise(findBookingId, valueBookingId);

    const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0;`;
    const total = BookingId[0]?.bookingId;
    const sumSubtotal = await queryPromise(sumSubTotal, total);
    // console.log(sumSubtotal[0].sum)
    const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
    const BookingValue = [sumSubtotal[0].sum, BookingId[0]?.bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    if (updatedValue?.length === 0) {
      console.error();
      res.status(500).send("Error updating booking");
    } else if (updatedValue[0]?.affectedRows === 0) {
      res
        .status(404)
        .json({ message: `Booking with bookingId ${uniqueId} not found` });
    } else {
      res.json({
        message: `Booking with bookingId ${uniqueId} updated successfully`,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(error.message);
  }
};

// SEARCH BY DATE

const getdateesubcomById = (req, res, next) => {
  try {
    const { year, month } = req.query;
    const sqlQuery = `SELECT 
      GROUP_CONCAT(booking_details.uniqueId) as id,
      booking_details.bookingId as bookingId,
      GROUP_CONCAT(booking_details.bookingDate) as Dates,
      CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName) as Booking_detail,
      ownerinfo.id as ownerId,
      ownerinfo.name as Client,
      booking_details.dogsid as DogId,
      COUNT(*) as totalbookings,
      SUM(booking_details.booking_amt) as bookingAMT
    FROM booking_details
    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
    INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
    INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
    INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
    WHERE
      booking_details.isDeleted = 0
      AND booking_details.is_completed = 1
      AND booking_details.isFulfilled = 0
      AND booking_details.isAccepted = 1
      AND YEAR(booking_details.bookingDate) = ?
      AND MONTH(booking_details.bookingDate) = ?
      AND bookingDate <= current_date()
    GROUP BY owner_walker_mapping.ownerId
    ORDER BY booking_details.bookingDate ASC`;

    connection.query(sqlQuery, [year, month], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        return res.status(500).json({ message: "Error executing SQL query" });
      }

      if (results.length > 0) {
        const fetchDogNamesPromises = results.map((result) => {
          const dogIds = result.DogId.split(",");

          const getDogNamesQuery = `SELECT GROUP_CONCAT(dogName) as dogsname FROM dogs WHERE id IN (?) AND isDeleted = 0 AND is_dead = 0`;

          return new Promise((resolve, reject) => {
            connection.query(getDogNamesQuery, [dogIds], (err, dogResults) => {
              if (err) {
                return reject(err);
              }

              result.Dog = dogResults[0]?.dogsname || null;
              resolve(result);
            });
          });
        });

        Promise.all(fetchDogNamesPromises)
          .then((finalResults) => {
            const totalBookingAmt = finalResults.reduce(
              (sum, result) => sum + (result.bookingAMT || 0),
              0
            );

            // console.log("Total Booking Amount: ", totalBookingAmt);

            res.json(finalResults);
          })
          .catch((error) => {
            console.error("Error fetching dog names: ", error);
            res.status(500).json({ message: "Error fetching dog names" });
          });
      } else {
        res.json(results);
      }
    });
  } catch (error) {
    console.error("Error: ", error);
    res.status(500).json({ message: error.message });
  }
};

// const getdateesubcomById = (req, res, next) => {
//   try {
//     const { year, month } = req.query;
//     const sqlQuery = `SELECT
//       GROUP_CONCAT(booking_details.uniqueId) as id,
//       booking_details.bookingId as bookingId,
//       GROUP_CONCAT(booking_details.bookingDate) as Dates,
//       CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName) as Booking_detail,
//       ownerinfo.id as ownerId,
//       ownerinfo.name as Client,
//       booking_details.dogsid as DogId,
//       COUNT(*) as totalbookings,
//       SUM(booking_details.booking_amt) as bookingAMT
//     FROM booking_details
//     INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
//     INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId
//     INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id
//     INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id
//     WHERE
//       booking_details.isDeleted = 0
//       AND booking_details.is_completed = 1
//       AND booking_details.isFulfilled = 0
//       AND booking_details.isAccepted = 1
//       AND YEAR(booking_details.bookingDate) = ?
//       AND MONTH(booking_details.bookingDate) = ?
//       AND bookingDate <= current_date()
//     GROUP BY owner_walker_mapping.ownerId
//     ORDER BY booking_details.bookingDate ASC`;

//     connection.query(sqlQuery, [year, month], async (err, results) => {
//       if (err) {
//         console.error("Error executing SQL query: ", err);
//         return res.status(500).json({ message: "Error executing SQL query" });
//       }
//       const allResult = await Promise.all(
//         results.map(async info =>{
//          const dogs = info.DogId
//          const dogIds = dogs.split(",");
//          const query1 = `SELECT  GROUP_CONCAT(dogname) as dogNames  FROM dogs WHERE id IN (?) AND isDeleted = 0 AND is_dead = 0`;
//          const val1 = [dogIds];
//          const queryRes1 = await queryPromise(query1, val1);

//          return{
//           ...info,
//           Dog: queryRes1[0]?.dogNames || null
//          }

//         })

//       )

//       res.json(allResult);
//     });
//   } catch (error) {
//     console.error("Error: ", error);
//     res.status(500).json({ message: error.message });
//   }
// };

// Processed booking
const getProcessedBooking = (req, res, next) => {
  try {
    connection.query(
      `SELECT booking_details.bookingId as id, CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName)
  as Booking_detail, 
                           ownerinfo.name as Client, 
                           doginfo.dogName as Dog, 
                           COUNT(*) as totalbookings, 
                           SUM(booking_details.subTotal) as bookingAMT 
                    FROM booking_details 
                      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
                      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
                      INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
                      INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
                      INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
                      LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid 
                    WHERE 
                      booking_details.isDeleted = 0 
                      AND booking_details.is_completed = 1 
                      AND booking_details.isFulfilled = 1
                      and booking_details.isAccepted = 1
                       AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
                    GROUP BY owner_walker_mapping.ownerId 
                    ORDER BY booking_details.bookingDate ASC`,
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
// Date of processed booking
const getdateProcessById = (req, res, next) => {
  try {
    const { year, month } = req.query;
    const sqlQuery = `SELECT booking_details.uniqueId as id,  CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName)
  as Booking_detail,
  ownerinfo.name as Client, 
  doginfo.dogName as Dog, 
  COUNT(*) as totalbookings, 
  SUM(booking_details.subTotal) as bookingAMT 
FROM booking_details 
INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid 
WHERE 
booking_details.isDeleted = 0 
AND booking_details.is_completed = 1 
AND booking_details.isFulfilled = 1
and booking_details.isAccepted = 1
 AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
AND YEAR(booking_details.bookingDate) = ?
AND MONTH(booking_details.bookingDate) = ?
GROUP BY owner_walker_mapping.ownerId 
ORDER BY booking_details.bookingDate ASC`;

    connection.query(sqlQuery, [year, month], (err, results) => {
      if (err) {
        console.error("Error executing SQL query: ", err);
        res.status(500).json({ message: "Error executing SQL query" });
        return;
      }

      res.json(results);
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
// get processed by id
const getProceesedById = (req, res, next) => {
  try {
    const bookingId = req.params.id;
    connection.query(
      `                   SELECT booking_details.uniqueId as id,  CONCAT(booking_details.bookingDay, " ", booking_details.bookingDate, " ", booking_details.serviceName)
      as Booking_detail,
                               ownerinfo.name as Client, 
                               doginfo.dogName as Dog
                        FROM booking_details 
                          INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
                          INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
                          INNER JOIN users as ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
                          INNER JOIN users as walkerinfo ON owner_walker_mapping.walkerId = walkerinfo.id 
                          INNER JOIN dogs as doginfo ON booking_details.dogsid = doginfo.id 
                          LEFT JOIN (SELECT id, GROUP_CONCAT(dogName) as dogsname FROM dogs GROUP BY id) AS subquery ON subquery.id = booking_details.dogsid 
                        WHERE 
                          booking_details.isDeleted = 0 
                          AND booking_details.is_completed = 1 
                          AND booking_details.isFulfilled = 1
                          and booking_details.isAccepted = 1
                           AND doginfo.isDeleted = 0
        AND doginfo.is_dead = 0
                          AND booking_details.bookingId = ?
                        ORDER BY booking_details.bookingDate ASC`,
      [bookingId],
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).send("Error fetching booking");
        } else {
          if (results.length === 0) {
            res
              .status(404)
              .json({ message: `Booking with ID ${bookingId} not found` });
          } else {
            res.json(results);
          }
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// MAKE A BOOKING
const makebookings = (req, res, next) => {
  try {
    connection.query(
      `SELECT 
    users.id, 
       users.name as Dog_Owner_Name,  
       users.email as Dog_Owner_Email, 
       users.mobileNumber as Dog_Owner_MobileNumber, 
       users.address as Dog_Owner_Address,
       dogs.dogPic as Dog_Picture, 
       dogs.id as Dog_id,
       dogs.dogName as Dog_Name, 
       dogs.age as Dog_Age
    from users
   inner join dogs on dogs.dogOwnerId = users.id
  WHERE users.userType = 'dog-owner'  AND users.client_status = 'active' and dogs.isDeleted = 0 and dogs.is_dead = 0 and users.isDeleted = 0 and name <> '' group by users.id order by name asc   `,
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
// Get by id
const makeBookingById = (req, res, next) => {
  try {
    const bookingId = req.params.id;
    connection.query(
      `SELECT 
        users.id, 
        users.name as Dog_Owner_Name,  
        users.email as Dog_Owner_Email, 
        users.mobileNumber as Dog_Owner_MobileNumber, 
        users.address as Dog_Owner_Address,
        dogs.dogPic as Dog_Picture, 
        dogs.id as Dog_id,
        dogs.dogName as Dog_Name, 
        dogs.age as Dog_Age
      FROM users
      INNER JOIN dogs ON dogs.dogOwnerId = users.id
      WHERE users.id = ? AND users.userType = 'dog-owner' AND users.client_status = 'active' AND dogs.isDeleted = 0 AND dogs.is_dead = 0`,
      [bookingId],
      (error, results) => {
        if (error) {
          console.error(error);
          res.status(500).json({ message: "Error fetching booking" });
        } else if (results.length === 0) {
          res.status(404).json({ message: "Booking not found" });
        } else {
          // Constructing single object with Dog_id and Dog_Name in an array
          const bookingDetails = {
            Dog_Details: results.map((result) => ({
              Dog_id: result.Dog_id,
              Dog_Name: result.Dog_Name,
              Dog_Picture: result.Dog_Picture,
            })),
            Dog_Owner_Name: results[0].Dog_Owner_Name,
            Dog_Owner_Email: results[0].Dog_Owner_Email,
            Dog_Owner_MobileNumber: results[0].Dog_Owner_MobileNumber,
            Dog_Owner_Address: results[0].Dog_Owner_Address,

            Dog_Owner_Id: results[0].id,
          };
          res.json(bookingDetails);
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

module.exports = {
  allbookings,
  allowners,
  allwalkers,
  allservices,
  allbookingtype,
  updateBookingById,
  // deleteBookingById,
  updwalker,
  bookingById,
  markBookingAsDeleted,
  getdateallbookingById,

  // PENDING..
  viewpending,
  cancelall,
  reassign,
  acceptall,
  deletePend,
  getPendById,
  getdatePendById,

  // reoccuring
  getreoccur,
  markBookingDeletedreoccur,
  reassignWalker,
  getReoccurById,
  getReoccurByIdReassign,
  reassignWalkerss,
  deleteReoccurById,
  updateReoccurById,
  updateDiscountById,
  getreoccurEdit,
  deleteReoccurByIdDate,
  walkerAssign,
  getdateReoccurById,
  getreoccurUnique,

  // Incomplete
  allincompbookings,
  markIncomAsCompl,
  deleteIncBooking,
  updateIncBookingById,
  getdateIncomById,

  // complete
  allcompbookings,
  deleteComBooking,
  updateComBookingById,
  getdateComById,
  // submit-complete
  getsubcom,
  getsubcomById,
  delSubByIdDate,
  amountbydate,
  getdateesubcomById,
  // Processed booking
  getProcessedBooking,
  getdateProcessById,
  getProceesedById,

  // MAKE A BOOKING
  makebookings,
  makeBookingById,
  // Same Schedule
  // insertSameSch,
};
