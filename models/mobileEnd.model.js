const mysql = require("mysql");
const axios = require("axios");
const proj4 = require("proj4");
const { queryPromise } = require("../utils/helper/queryExec");
const { notificationLog } = require("../utils/helper/notificationStructure");
const { notificationHelper } = require("../utils/helper/notification");
const { sendGlobalNotification } = require("../utils/helper/notification");
const moment = require("moment");
const bcrypt = require("bcryptjs");
const AWS = require("aws-sdk");
const jwt = require("jsonwebtoken");
// const path = require("path");
const fs = require("fs");
require("dotenv").config();
function generateAccessToken(user) {
  const { email } = user;
  return jwt.sign(email, process.env.ACCESS_TOKEN_SECRET);
}

const connection = require("../config/connection");
const { log } = require("winston");
const { tokenChecker } = require("../utils/helper/tokenChecker");
const { createBookingHelper } = require("../utils/helper/createBookingHelper");
const gocardless = require("gocardless-nodejs");
const constants = require("gocardless-nodejs/constants");

const client = gocardless(
  process.env.GoCardlessAccessToken,
  constants.Environments.Live
);

const formatDate = (dateString) => {
  const newDate = dateString?.toString();
  // console.log(newDate);

  const [day, month, year] = newDate?.split("-");
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

// Register
const Register = async (req, res, next) => {
  try {
    const {
      password,
      gcmId,
      latitude,
      name,
      fcm_token,
      userType,
      email,
      longitude,
    } = req.body;

    const apiToken = generateAccessToken({ email });
    const encryptPassword = await bcrypt.hash(password, 10);
    const query = `select count(*) as count from users where email = ? and isDeleted = 0`;
    const val = [email];
    const queryRes = await queryPromise(query, val);
    if (queryRes[0]?.count > 0) {
      res.status(200).json({
        code: 200,
        code_status: 203,
        status: true,
        message: `user already exists`,
      });
    } else {
      const query = `
      INSERT INTO users 
        (password, gcmId, latitude, name, deviceToken, userType, email, longitude, api_token) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

      const values = [
        encryptPassword,
        gcmId,
        latitude,
        name,
        fcm_token,
        userType,
        email,
        longitude,
        apiToken,
      ];

      const results = await queryPromise(query, values);

      if (results?.insertId) {
        res.json({
          code: 200,
          code_status: 200,
          status: true,
          message: "Thank you for signing up.",
        });
      } else {
        res.status(500).json({
          code_status: 500,
          status: false,
          message: "Registration failed",
        });
      }
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal server error",
    });
  }
};
// Login
const userLogin = async (req, res) => {
  try {
    const { gcmId, fcmToken, email } = req.body;
    // console.log(req.body)
    const query = `select * from users where email = ? and isDeleted = 0 `;
    const values = [email];
    const queryRes = await queryPromise(query, values);

    const query1 = `select * from users where userType = "dog-walker" and isDeleted = 0 `;
    const values1 = [email];
    const queryRes1 = await queryPromise(query1, values1);

    const apiToken = generateAccessToken({ email });

    const tokenQuery = `UPDATE users set api_token = ? WHERE email = ?`;
    const tokenValue = [apiToken, email];
    const tokenRes = await queryPromise(tokenQuery, tokenValue);

    const fcmQuery = `UPDATE users set deviceToken = ? WHERE email = ?`;
    const fcmValue = [fcmToken, email];
    const fcmRes = await queryPromise(fcmQuery, fcmValue);

    if (tokenRes?.affectedRows > 0) {
      if (queryRes?.length > 0) {
        const { api_token, userType, password } = queryRes[0];

        const match = await bcrypt.compare(req?.body?.password, password);
        // console.log(password)

        if (!match) {
          res.status(400).json({
            code: 400,
            code_status: 400,
            status: false,
            message: "invalid password",
          });
        } else {
          res.status(200).json({
            code: 200,
            code_status: 200,
            status: true,
            data: {
              token: apiToken,
              userType,
              dogwalker: [...queryRes1],
              redirect: 1,
              userData: { ...queryRes[0] },
              isWalkerAvailable: 0,
            },
          });
        }
      } else {
        res.status(200).json({
          code: 401,
          code_status: 201,
          status: false,
          error:
            "Invalid Credentials. Please make sure you entered the right information.",
        });
      }
    } else {
      res.status(200).json({
        code: 401,
        code_status: 201,
        status: false,
        error:
          "Invalid Credentials. Please make sure you entered the right information.",
      });
    }
  } catch (error) {
    throw error;
  }
};

// previous booking

const previous = async (req, res, next) => {
  try {
    const resToken = await tokenChecker(req.headers.authorization);
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { previous_data: "" },
      });
    }
    const date = moment().format("YYYY-MM-DD");

    const query = `SELECT booking_details.bookingDate, booking_details.serviceName, booking_details.serviceId, booking_details.is_completed
      FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN users ON users.id = booking_details.userId 
      WHERE booking_details.isDeleted = 0 AND booking_details.bookingDate < '${date}' 
     AND booking_master.isCancelled = 0 and users.api_token = '${token}' order by booking_details.bookingDate asc`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: { previous_data: "" },
          });
        }

        const info = results;
        const result = {};

        info.forEach((item) => {
          const date = moment(item.bookingDate).format("YYYY-MM-DD");
          const serviceName = item.serviceName;
          const isCompleted = item.is_completed;
          const serviceId = item.serviceId;

          if (!result[date]) {
            result[date] = {};
          }

          if (!result[date][serviceName]) {
            result[date][serviceName] = 0;
          }

          result[date][serviceName] = serviceId;
          result[date]["is_completed"] = isCompleted;
        });

        const finalResult = {
          previous_data: result,
        };

        res.status(200).json({
          code: 200,
          status: true,
          code_status: 200,
          data: finalResult,
        });
      }
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: "Error fetching users",
    });
  }
};

// upcoming booking
const upcoming = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { upcoming_data: "" },
      });
    }
    const date = moment().format("YYYY-MM-DD");
    const query = `select booking_details.bookingDate,booking_details.serviceName, booking_details.serviceId,booking_master.bookingType
    from booking_details inner join booking_master on booking_master.bookingId = booking_details.bookingId
    inner join users on users.id = booking_details.userId where booking_details.isDeleted = 0  and booking_master.isCancelled = 0 and booking_details.bookingDate >= '${date}' 
    and users.api_token = '${token}' order by booking_details.bookingDate asc`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: { upcoming_data: "" },
          });
        } else {
          const info = results;

          const result = {};

          info.forEach((item) => {
            const date = moment(item.bookingDate).format("YYYY-MM-DD");
            const serviceName = item.serviceName;
            const isCompleted = item.is_completed;
            const serviceId = item.serviceId;

            if (!result[date]) {
              result[date] = {};
            }

            if (!result[date][serviceName]) {
              result[date][serviceName] = 0;
            }

            result[date][serviceName] = serviceId;
            result[date]["is_completed"] = isCompleted;
          });

          const finalResult = {
            upcoming_data: result,
          };
          res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: finalResult,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: "Error fetching users",
    });
  }
};

// owner_calender booking
const owner_calendar = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(tokenHeader);

    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { previous_data: "" },
      });
    }

    const { date, latitude, id, longitude } = req.body;

    // Query to check if the booking is recurring
    const query1 = `SELECT isEveryWeek AS isRecurring FROM booking_master INNER JOIN booking_details ON booking_details.bookingId = booking_master.bookingId WHERE booking_master.userId = ? AND booking_details.bookingDate = ?`;
    const val1 = [id, date];
    const queryRes1 = await queryPromise(query1, val1);

    // Query to get booking details
    const query2 = `SELECT booking_details.dogsid, booking_details.uniqueId, booking_details.bookingId, booking_details.serviceId, booking_details.serviceName, booking_details.is_completed FROM booking_details WHERE booking_details.isDeleted = 0 AND booking_details.bookingDate = ? AND userId = ?`;
    const val2 = [date, id];
    const queryRes2 = await queryPromise(query2, val2);

    if (!queryRes2.length) {
      return res.status(404).json({
        code: 404,
        code_status: 404,
        status: false,
        message: "No booking details found",
      });
    }

    const dogIds = queryRes2.map((booking) => booking.dogsid).join(",");
    const bookingDetails = queryRes2.map((booking) => ({
      uniqueId: booking.uniqueId,
      bookingId: booking.bookingId,
      serviceId: booking.serviceId,
      serviceName: booking.serviceName,
      is_completed: booking.is_completed,
      dogIds: booking.dogsid.split(",").map(Number),
    }));

    // Query to get walker details for each booking
    const walkerPromises = bookingDetails.map(async (booking) => {
      const query3 = `SELECT walkerId FROM owner_walker_mapping INNER JOIN booking_details ON booking_details.bookingId = owner_walker_mapping.bookingId WHERE booking_details.userId = ? AND booking_details.bookingId = ?`;
      const val3 = [id, booking.bookingId];
      const queryRes3 = await queryPromise(query3, val3);
      const walkerId = queryRes3[0]?.walkerId;

      const query4 = `SELECT * FROM users WHERE id = ?`;
      const val4 = [walkerId];
      const walkerDetails = await queryPromise(query4, val4);

      return {
        ...booking,
        walkerDetails: walkerDetails[0],
      };
    });

    const bookingWithWalkerDetails = await Promise.all(walkerPromises);

    // Query to get dog details
    const query5 = `SELECT id AS dogId, dogName, dogPic, breed, age FROM dogs WHERE id IN (${dogIds})`;
    const val5 = [];
    const dogs = await queryPromise(query5, val5);

    const response = {
      code: 200,
      code_status: 200,
      status: true,
      data: {
        previous_data: bookingWithWalkerDetails.map((booking) => {
          let latFrom = parseFloat(latitude) || 0;
          let lonFrom = parseFloat(longitude) || 0;
          let latTo = parseFloat(booking.walkerDetails?.latitude) || 0;
          let lonTo = parseFloat(booking.walkerDetails?.longitude) || 0;

          const latDelta = latTo - latFrom;
          const lonDelta = lonTo - lonFrom;
          const angle =
            2 *
            Math.asin(
              Math.sqrt(
                Math.pow(Math.sin(latDelta / 2), 2) +
                  Math.cos(latFrom) *
                    Math.cos(latTo) *
                    Math.pow(Math.sin(lonDelta / 2), 2)
              )
            );
          const earthRadius = 3959;
          const distance = Math.round(angle * earthRadius * 100) / 100;

          const dogdetails = dogs
            .filter((dog) => booking.dogIds.includes(dog.dogId))
            .map((dog) => ({
              id: dog.dogId,
              dogName: dog.dogName,
              dogPic: dog.dogPic,
              breed: dog.breed,
              age: dog.age,
            }));

          return {
            id: booking.walkerDetails.id,
            name: booking.walkerDetails.name,
            email: booking.walkerDetails.email,
            mobileNumber: booking.walkerDetails.mobileNumber,
            whatsupNumber: booking.walkerDetails.whatsupNumber,
            thumbProfilePicture: booking.walkerDetails.thumbProfilePicture,
            profilePicture: booking.walkerDetails.profilePicture,
            identityNumber: booking.walkerDetails.identityNumber,
            identityImage: booking.walkerDetails.identityImage,
            isDeleted: booking.walkerDetails.isDeleted,
            api_token: booking.walkerDetails.api_token,
            created_at: booking.walkerDetails.created_at,
            updated_at: booking.walkerDetails.updated_at,
            userType: booking.walkerDetails.userType,
            isDogWalker: booking.walkerDetails.isDogWalker,
            latitude: booking.walkerDetails.latitude,
            longitude: booking.walkerDetails.longitude,
            address_line: booking.walkerDetails.address_line,
            address: booking.walkerDetails.address,
            address_line1: booking.walkerDetails.address_line1,
            address_line2: booking.walkerDetails.address_line2,
            house_number: booking.walkerDetails.house_number,
            street_name: booking.walkerDetails.street_name,
            posttown: booking.walkerDetails.posttown,
            country: booking.walkerDetails.country,
            postcode: booking.walkerDetails.postcode,
            walkerband: booking.walkerDetails.walkerband,
            ownerDiscount: booking.walkerDetails.ownerDiscount,
            discount_from: booking.walkerDetails.discount_from,
            discount_to: booking.walkerDetails.discount_to,
            gcmId: booking.walkerDetails.gcmId,
            gcmUpdatedAt: booking.walkerDetails.gcmUpdatedAt,
            fcm_token: booking.walkerDetails.fcm_token,
            fcm_token_updated_at: booking.walkerDetails.fcm_token_updated_at,
            appVersion: booking.walkerDetails.appVersion,
            deviceToken: booking.walkerDetails.deviceToken,
            tokenUpdatedAt: booking.walkerDetails.tokenUpdatedAt,
            badgeCount: booking.walkerDetails.badgeCount,
            web_player_id: booking.walkerDetails.web_player_id,
            client_status: booking.walkerDetails.client_status,
            walker_login_status: booking.walkerDetails.walker_login_status,
            hide_in_walkers_list: booking.walkerDetails.hide_in_walkers_list,
            distance1: distance,
            dogdetails,
            uniqueId: booking.uniqueId,
            bookingId: booking.bookingId,
            serviceId: booking.serviceId,
            serviceName: booking.serviceName,
            iscompleted: booking.is_completed,
            is_completed: booking.is_completed,
            isRecurring: 0,
          };
        }),
      },
    };

    res.json(response);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: error?.message || "Error fetching users",
    });
  }
};

//  edit booking

const edit_booking = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking not exist",
      });
    }

    const {
      rate,
      bookingDate,
      subTotal,
      serviceId,
      serviceName,
      ownerId,
      bookingId,
    } = req.body;

    const query = `
      UPDATE booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
      INNER JOIN users ON owner_walker_mapping.ownerId = users.id 
      SET booking_details.rate = ?, 
          booking_details.subTotal = ?, 
          booking_details.serviceId = ?, 
          booking_details.serviceName = ?
      WHERE booking_details.bookingId = ${bookingId}
        AND booking_details.isDeleted = 0 
        AND booking_details.is_completed = 0 
       and booking_details.bookingDate = '${bookingDate}'
 and users.api_token = '${token}' and booking_details.userId = ${ownerId}
 ;
    `;

    const values = [rate, subTotal, serviceId, serviceName];

    const results = await queryPromise(query, values);

    if (results.affectedRows === 0) {
      return res.status(401).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking not exist",
      });
    }

    const sumSubTotalQuery = `SELECT SUM(subTotal) AS sum FROM booking_details WHERE bookingId = ? and isDeleted = 0;`;
    const sumSubtotal = await queryPromise(sumSubTotalQuery, [bookingId]);

    const updateBookingMasterQuery = `UPDATE booking_master SET bookingValue = ? WHERE bookingId = ?;`;
    const updateBookingMasterValues = [sumSubtotal[0].sum, bookingId];
    await queryPromise(updateBookingMasterQuery, updateBookingMasterValues);
    // await notificationLog(data, "reassign");
    return res.status(200).json({
      code: 200,
      code_status: 202,
      status: true,
      data: "Booking edited successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Internal Server Error",
    });
  }
};

// remove dog

const deleteDog = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(500).json({
        code: 500,
        status: false,
        code_status: 203,
        message: "Some issue in deleting dogs",
      });
    }

    const { dogId } = req.body;

    const query = `UPDATE dogs
      INNER JOIN users ON users.id = dogs.dogOwnerId
      SET dogs.isDeleted = 1  and users.api_token = '${token}' 
      WHERE dogs.id = ? ;`;
    value = [dogId];
    connection.query(query, [dogId, value], (error, results, fields) => {
      if (error) {
        console.error(error);
        return res.status(500).json({
          code: 500,
          status: false,
          code_status: 203,
          message: "Some issue in deleting dogs",
        });
      }

      if (results.affectedRows === 0) {
        // No rows affected means either the dogId or the token is invalid
        return res.status(401).json({
          code: 500,
          status: false,
          code_status: 203,
          message: "Some issue in deleting dogs",
        });
      }

      res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "Dog deleted successfully",
      });
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ code: 500, status: false, message: "Internal Server Error" });
  }
};

// get dog
const getDogDetails = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }
    query = `SELECT dogs.id, dogs.dogName, dogs.dogOwnerId, dogs.dogPic, dogs.breed, dogs.size, dogs.gender, dogs.age, dogs.isFriendWithDogs, dogs.isFriendWithKids, dogs.isDeleted, dogs.created_at, dogs.is_dead, dogs.death_date
    FROM dogs 
    INNER JOIN users ON users.id = dogs.dogOwnerId WHERE dogs.isDeleted = 0  and users.api_token = '${token}'  `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        return res
          .status(500)
          .json({ code: 500, status: false, message: "Error fetching dogs" });
      }

      if (results.length === 0) {
        // No records found, which means the token is invalid
        return res.status(200).json({
          code: 200,
          status: false,
          code_status: 203,
          message: "No data found",
        });
      } else {
        res.json({
          code: 200,
          status: true,
          code_status: 200,
          message: "Dogs list found",
          dogs: results,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// edit dog details
const dog_edit = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const { dogId, dogPic, dogName, age } = req.body;
    const resToken = await tokenChecker(req.headers.authorization);

    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }

    let updates = [];
    let values = [];

    if (dogName !== undefined && dogName !== "") {
      updates.push("dogs.dogName = ?");
      values.push(dogName);
    }
    if (dogPic !== undefined && dogPic !== "") {
      updates.push("dogs.dogPic = ?");
      values.push(dogPic);
    }
    if (age !== undefined && age !== "") {
      updates.push("dogs.age = ?");
      values.push(age);
    }

    if (updates.length === 0) {
      // No valid updates provided
      return res.status(400).json({
        code: 400,
        code_status: 400,
        status: false,
        message: "No valid update parameters provided.",
      });
    }

    const query = `
      UPDATE dogs
      INNER JOIN users ON dogs.dogOwnerId = users.id
      SET ${updates.join(", ")}
      WHERE dogs.id = ? AND users.api_token = ?;
    `;

    values.push(dogId);
    values.push(token);

    connection.query(query, values, (error, results) => {
      if (error) {
        console.error(error);
        res
          .status(500)
          .json({ code: 500, status: false, message: "Error updating dogs" });
      } else {
        if (results.affectedRows > 0) {
          res.json({
            code: 201,
            status: true,
            code_status: 200,
            message: "Dogs updated successfully.",
          });
        } else {
          // No records found, which means the token is invalid
          return res.status(401).json({
            code: 401,
            status: false,
            code_status: 203,
            message: "No data found",
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// insert dog
const insertDog = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }
    const query1 = `select id from users where api_token = ?`;
    const value1 = [token];
    const queryRes1 = await queryPromise(query1, value1);
    const { dogName, dogPic, age } = req.body;

    const query = `INSERT INTO dogs (dogName,dogOwnerId, dogPic, age) VALUES (?, ?,?, ?)`;
    const values = [dogName, queryRes1[0].id, dogPic, age];

    try {
      // Assuming you have a queryPromise function that returns a promise for your database query.
      const queryRes = await queryPromise(query, values);

      // Check if the query was successful
      if (queryRes.affectedRows > 0) {
        res.status(200).json({
          code: 200,
          status: true,
          code_status: 200,
          message: "Dogs registered successfully.",
        });
      } else {
        res.status(200).json({
          code: 500,
          code_status: 202,
          status: false,
          message: "User is not valid",
        });
      }
    } catch (error) {
      console.error(error);
      res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: error?.message || "Internal Server Error",
    });
  }
};

// walker list
const walker_list = async (req, res, next) => {
  try {
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }
    query = `SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, 
    tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE userType = 'dog-walker' AND client_status = 'active' and isDeleted = 0 AND whatsupNumber IS NOT NULL AND mobileNumber IS NOT NULL AND whatsupNumber!= '' AND mobileNumber!= '';`;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        return res
          .status(500)
          .json({ code: 500, status: false, message: "Error fetching dogs" });
      }

      if (results.length === 0) {
        // No records found, which means the token is invalid
        return res.status(401).json({
          code: 401,
          status: false,
          code_status: 203,
          message: "No data found",
        });
      } else {
        res.json({
          code: 200,
          status: true,
          code_status: 200,
          message: "Dog Walker list",
          user: results,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

const walker_list1 = async (req, res, next) => {
  try {
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }
    query = `SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, 
    tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE userType = 'dog-walker' AND client_status = 'active' and isDeleted = 0 AND whatsupNumber IS NOT NULL AND mobileNumber IS NOT NULL AND whatsupNumber!= '' AND mobileNumber!= '' ;`;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        return res
          .status(500)
          .json({ code: 500, status: false, message: "Error fetching dogs" });
      }

      if (results.length === 0) {
        // No records found, which means the token is invalid
        return res.status(401).json({
          code: 401,
          status: false,
          code_status: 203,
          message: "No data found",
        });
      } else {
        res.json({
          code: 200,
          status: true,
          code_status: 200,
          message: "Dog Walker list",
          user: results,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// const walker_list1 = async (req, res, next) => {
//   try {
//     const { date } = req.body;

//     const resToken = await tokenChecker(req.headers.authorization);
//     if (!resToken) {
//       return res.status(401).json({
//         code: 401,
//         code_status: 401,
//         status: false,
//         message: "Unauthorized: Missing bearer token",
//       });
//     }

//     const query1 =
//       "SELECT id FROM users WHERE userType = 'dog-walker' AND client_status = 'active' and isDeleted = 0 AND whatsupNumber IS NOT NULL AND mobileNumber IS NOT NULL;";
//     const queryRes1 = await queryPromise(query1);

//     if (queryRes1.length === 0) {
//       return res.status(404).json({
//         code: 404,
//         status: false,
//         code_status: 204,
//         message: "No active dog walkers found",
//       });
//     }

//     const dateList = date.map((d) => `'${d}'`).join(",");

//     // Second, get the list of walkers who have holidays on the given dates
//     const query2 = `SELECT DISTINCT walker_id FROM walkers_holidays WHERE holiday_date IN (${dateList})`;
//     const queryRes2 = await queryPromise(query2);

//     let query;
//     if (queryRes2.length === 0) {
//       // If no walkers are on holiday, fetch all active dog walkers
//       query = `
//         SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken,
//         tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list
//         FROM users
//         WHERE userType = 'dog-walker' AND client_status = 'active' AND isDeleted = 0 AND whatsupNumber IS NOT NULL AND mobileNumber IS NOT NULL;
//       `;
//     } else {
//       // Extract walker IDs who are on holiday
//       const holidayWalkerIds = queryRes2.map((row) => row.walker_id).join(",");

//       // Get the details of walkers who are not on holiday
//       query = `
//         SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken,
//         tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list
//         FROM users
//         WHERE userType = 'dog-walker' AND client_status = 'active' AND isDeleted = 0 AND whatsupNumber IS NOT NULL AND mobileNumber IS NOT NULL
//         AND id NOT IN (${holidayWalkerIds});
//       `;
//     }

//     const results = await queryPromise(query);

//     if (results.length === 0) {
//       return res.status(404).json({
//         code: 404,
//         status: false,
//         code_status: 204,
//         message: "No available dog walkers found",
//       });
//     }

//     res.json({
//       code: 200,
//       status: true,
//       code_status: 200,
//       message: "Dog Walker list",
//       user: results,
//     });
//   } catch (error) {
//     res.status(500).json({ code: 500, status: false, message: error?.message });
//   }
// };

// previous reoccuring bookings
const previous_reoccuring = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { previous_data: "" },
      });
    }
    const query = `SELECT booking_details.bookingDay,booking_details.bookingId, booking_details.serviceName, booking_details.serviceId,booking_details.numOfDogs
    FROM booking_details 
    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
    INNER JOIN users ON users.id = booking_details.userId 
    WHERE booking_details.isDeleted = 0 
     AND booking_master.isCancelled = 0 and   booking_master.isEveryWeek = 1  and users.api_token = '${token}' group by booking_details.bookingDay  `;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 401,
          status: false,
          code_status: 401,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          // No results mean the token is invalid
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: { previous_data: "" },
          });
        }

        // const info = results;

        // const result = {};

        // info.forEach((item) => {
        //   const date = moment(item.bookingDate).format("YYYY-MM-DD");
        //   const serviceName = item.serviceName;
        //   const isCompleted = item.is_completed;
        //   const serviceId = item.serviceId;

        //   if (!result[date]) {
        //     result[date] = {};
        //   }

        //   if (!result[date][serviceName]) {
        //     result[date][serviceName] = 0;
        //   }

        //   result[date][serviceName] = serviceId;
        //   result[date]["is_completed"] = isCompleted;
        // });

        // const finalResult = {
        //   previous_data: result,
        // };

        res.status(200).json({
          code: 200,
          status: true,
          code_status: 200,
          data: { previous_data: results },
        });
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// upcoming reoccuring count
const reoccuring_counts = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        code_status: 200,
        status: true,
        orders: "",
      });
    }
    const query = `SELECT count(*) as orders
    FROM booking_details 
    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
    INNER JOIN users ON users.id = booking_details.userId 
    WHERE booking_details.isDeleted = 0 
      AND booking_master.isCancelled = 0 and   booking_master.isEveryWeek = 1  and users.api_token = '${token}' `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res
          .status(500)
          .json({ code: 500, status: false, message: "Error fetching users" });
      } else {
        const ordersCount = results[0] ? results[0].orders : 0;
        res.json({
          code: 200,
          code_status: 200,
          status: true,
          orders: ordersCount,
        });
      }
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// user profile

const user_profile = async (req, res, next) => {
  try {
    const prefix = "Bearer";
    const resToken = await tokenChecker(req.headers.authorization);
    const tokens = req.headers.authorization?.split(" ")[1];
    const value = tokens?.substring(prefix.length);
    if (!resToken) {
      return res.status(401).json({
        user: "",
        code_status: 200,
        code: 200,
        status: true,
      });
    }

    const query = "SELECT * FROM users WHERE api_token = ?";
    const values = [tokens];

    const queryRes = await queryPromise(query, values);

    if (queryRes.length === 0) {
      // Handle case when no user is found with the given token
      return res.status(404).json({
        user: "",
        code_status: 200,
        code: 200,
        status: true,
      });
    }

    const user = queryRes[0];
    const userProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber,
      whatsupNumber: user.whatsupNumber,
      address_line1: user.address_line1,
      address_line2: user.address_line2,
      town: user.town,
      country: user.country,
      postcode: user.postcode,
      address: user.address,
      profilePicture: user.profilePicture,
      thumbProfilePicture: user.thumbProfilePicture,
      userType: user.userType,
      isDogWalker: user.isDogWalker,
      latitude: user.latitude,
      longitude: user.longitude,
      gcmId: user.gcmId,
      gcmUpdatedAt: user.gcmUpdatedAt,
      deviceToken: user.deviceToken,
      created_at: user.created_at,
      updated_at: user.updated_at,
    };

    res.status(200).json({
      user: userProfile,
      code_status: 200,
      code: 200,
      status: true,
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// edit profile
// const edit_profile = async (req, res, next) => {
//   try {
//     const {
//       country,
//       profilePicture,
//       whatsupNumber,
//       town,
//       mobileNumber,
//       latitude,
//       name,
//       postcode,
//       addressline2,
//       addressline1,
//       email,
//       longitude,
//     } = req.body;

//     const prefix = "Bearer";
//     const resToken = await tokenChecker(req.headers.authorization);

//     const tokens = req.headers.authorization?.split(" ")[1];
//     const value = tokens?.substring(prefix.length);

//     if (!resToken) {
//       return res.status(401).json({
//         code: 401,
//         code_status: 401,
//         status: false,
//         message: "Unauthorized: Missing bearer token",
//       });
//     }
//     const address = [addressline1, addressline2, town, country, postcode]
//       .filter(Boolean)
//       .join(", ");
//     const query = `UPDATE users SET country = ?, profilePicture = ?,thumbProfilePicture = ?, whatsupNumber = ?, posttown = ?, mobileNumber = ?, latitude = ?, name = ?,address = '${address}', postcode = ?, address_line2 = ?, address_line1 = ?, email = ?, longitude = ? WHERE api_token = ?`;
//     const values = [
//       country,
//       profilePicture,
//       profilePicture,
//       whatsupNumber,
//       town,
//       mobileNumber,
//       latitude,
//       name,
//       postcode,
//       addressline2,
//       addressline1,
//       email,
//       longitude,
//       tokens,
//     ];

//     const queryRes = await queryPromise(query, values);

//     if (queryRes.length === 0) {
//       // Handle case when no user is found with the given token
//       return res.status(404).json({
//         code: 404,
//         code_status: 404,
//         status: false,
//         message: "User not found",
//       });
//     }

//     res.status(200).json({
//       code: 201,
//       code_status: 200,
//       status: true,
//       message: "Profile data successfully updated.",
//     });
//   } catch (error) {
//     res.status(500).json({ code: 500, status: false, message: error?.message });
//   }
// };
const edit_profile = async (req, res, next) => {
  try {
    const {
      country,
      profilePicture,
      whatsupNumber,
      town,
      mobileNumber,
      latitude,
      name,
      postcode,
      addressline2,
      addressline1,
      email,
      longitude,
    } = req.body;

    const prefix = "Bearer";
    const resToken = await tokenChecker(req.headers.authorization);

    const tokens = req.headers.authorization?.split(" ")[1];
    const value = tokens?.substring(prefix.length);

    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }

    let updates = [];
    let values = [];

    if (country !== undefined && country !== "") {
      updates.push("country = ?");
      values.push(country);
    }
    if (profilePicture !== undefined && profilePicture !== "") {
      updates.push("profilePicture = ?");
      updates.push("thumbProfilePicture = ?");
      values.push(profilePicture);
      values.push(profilePicture);
    }
    if (whatsupNumber !== undefined && whatsupNumber !== "") {
      updates.push("whatsupNumber = ?");
      values.push(whatsupNumber);
    }
    if (town !== undefined && town !== "") {
      updates.push("posttown = ?");
      values.push(town);
    }
    if (mobileNumber !== undefined && mobileNumber !== "") {
      updates.push("mobileNumber = ?");
      values.push(mobileNumber);
    }
    if (latitude !== undefined && latitude !== "") {
      updates.push("latitude = ?");
      values.push(latitude);
    }
    if (name !== undefined && name !== "") {
      updates.push("name = ?");
      values.push(name);
    }
    if (postcode !== undefined && postcode !== "") {
      updates.push("postcode = ?");
      values.push(postcode);
    }
    if (addressline2 !== undefined && addressline2 !== "") {
      updates.push("address_line2 = ?");
      values.push(addressline2);
    }
    if (addressline1 !== undefined && addressline1 !== "") {
      updates.push("address_line1 = ?");
      values.push(addressline1);
    }
    if (email !== undefined && email !== "") {
      updates.push("email = ?");
      values.push(email);
    }
    if (longitude !== undefined && longitude !== "") {
      updates.push("longitude = ?");
      values.push(longitude);
    }

    if (updates.length === 0) {
      // No valid updates provided
      return res.status(400).json({
        code: 400,
        code_status: 400,
        status: false,
        message: "No valid update parameters provided.",
      });
    }

    const address = [addressline1, addressline2, town, country, postcode]
      .filter(Boolean)
      .join(", ");

    updates.push(`address = '${address}'`);

    const query = `UPDATE users SET ${updates.join(", ")} WHERE api_token = ?`;
    values.push(tokens);

    const queryRes = await queryPromise(query, values);

    if (queryRes.length === 0) {
      // Handle case when no user is found with the given token
      return res.status(404).json({
        code: 404,
        code_status: 404,
        status: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      message: "Profile data successfully updated.",
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// logout
const Logout = async (req, res) => {
  try {
    const prefix = "Bearer";
    const resToken = await tokenChecker(req.headers.authorization);

    const tokens = req.headers.authorization?.split(" ")[1];
    const value = tokens?.substring(prefix.length);

    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }

    const tokenQuery = `update users set api_token = null where api_token = ?`;
    const tokenValue = [tokens];
    const tokenRes = await queryPromise(tokenQuery, tokenValue);

    if (tokenRes?.affectedRows > 0) {
      res.status(200).json({
        code: 200,
        code_status: 200,
        status: true,
        message: "You have successfully logged out.",
      });
    } else {
      res.status(400).json({
        code: 400,
        code_status: 400,
        status: false,
        message: "Could not logout",
      });
    }
  } catch (error) {
    throw error;
  }
};

// create booking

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

//     // Convert date strings to YYYY-MM-DD format
//     const formattedBookingStartDate = formatDate(bookingStartDate);
//     const formattedBookingEndDate = formatDate(bookingEndDate);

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

//     // mandate id
//     const query12 = "SELECT * FROM userAccount where ownerid = ? ";
//     const values12 = [resID[0].id];
//     const mandateRes = await queryPromise(query12, values12);
//     const mandId = mandateRes[0]?.mandateid;

//     if (resID?.length > 0) {
//       const { id } = resID[0];

//       //  check if user has already booking on that day
//       const ExistingData = bookingDetails?.map(async (item) => {
//         // Convert bookingDate from dd-mm-yy to yy-mm-dd
//         const [day, month, year] = item.bookingDate.split("-");
//         const formattedDate = `${year}-${month}-${day}`;
//         const bookingExist = `
//             select *
//             from booking_details
//             inner join booking_master
//             on booking_master.bookingId = booking_details.bookingId
//             where booking_details.userId = ?
//             and bookingDate = ?
//             and isDeleted = 0
//             and booking_master.bookingType = ?`;
//         const valueExist = [id, formattedDate, bookingType];
//         const response = await queryPromise(bookingExist, valueExist);
//         // console.log(valueExist);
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
//         if (bookingType === "Overnight") {
//           const overQuery = bookingDetails?.map(async (item) => {
//             function convertDateFormat(dateStr) {
//               const [day, month, year] = dateStr.split("-");
//               return `${year}-${month}-${day}`;
//             }

//             // Use the function to format the bookingDate
//             const formattedBookingDate = convertDateFormat(item.bookingDate);
//             const overnight = `update booking_details set isDeleted = 1 where booking_details.userId = ${id} and bookingDay = '${item.bookingDay}' and bookingDate = '${formattedBookingDate}'`;

//             // const overnightExist = [id, item.bookingDay,item.bookingDate];
//             // console.log(overnight)
//             const response = await queryPromise(overnight);
//           });
//         }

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

//           //         const query4 = `
//           //         insert into booking_payments (bookingId,userId,amount,bookingStartDate,bookingEndDate,createdOn)
//           // VALUES (?, ?, ?, ? ,?, ?)`;

//           //         const values4 = [
//           //           insertId,
//           //           id,
//           //           bookingValue,
//           //           formattedBookingStartDate,
//           //           formattedBookingEndDate,
//           //           unixTimestamp,
//           //         ];
//           //         const results4 = await queryPromise(query4, values4);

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
//               item.bookingDate, // Format the booking date here
//               item.bookingDay,
//               item.pickup,
//               item.dropOff,
//               Array.isArray(item.dogsid) ? item.dogsid?.join(",") : item.dogsid,
//               unixTimestamp,
//             ];
//             // console.log("?????",item.bookingDate)
//             await queryPromise(query2, value2);

//             // booking_payments
//             const query4 = `
//             insert into booking_payments (bookingId,userId,amount,bookingStartDate,bookingEndDate,createdOn)
//     VALUES (?, ?, ?, ? ,?, ?)`;

//             const values4 = [
//               insertId,
//               id,
//               item.subTotal,
//               item.bookingDate,
//               item.bookingDate,
//               unixTimestamp,
//             ];
//             const results4 = await queryPromise(query4, values4);

//             // reoccuring
//             // const createdOn = new Date();
//             // if(req.body.bookingType === "Normals"){
//             //   booking_request = {bookingType,bookingStartDate,bookingEndDate,bookingValue,isEveryWeek,reoccuringStartDate,walkers:[],
//             //     bookingDetails:[{dropOff,pickup,rate,subTotal,dogsid:[],serviceId}]}
//             //   const query11 = `
//             //   INSERT INTO re_occuring_booking (bookingId, bookingEndDate, booking_request, isDeleted, createdOn) VALUES (?, ?, ?, ?, ?, ?)`;

//             //   const values11 = [
//             //     [insertId, bookingEndDate, booking_request, 0, createdOn]
//             //   ];
//             //   const results11 = await queryPromise(query4, values4);
//             // }
//           });
//           const bookingRes = await Promise.all(detailsQuery);

//           connection.query(
//             "SELECT * FROM userAccount WHERE ownerid = ? ",
//             [resID[0].id],
//             (error, results, fields) => {
//               if (error) throw error;

//               if (results.length === 0) {
//                 // User account does not exist, create a new one
//                 connection.query(
//                   "SELECT * FROM users WHERE id = ? LIMIT 1",
//                   [resID[0].id],
//                   (error, userResults, fields) => {
//                     if (error) throw error;

//                     const user_name = userResults[0].name.trim();
//                     const last_name = user_name.includes(" ")
//                       ? user_name.replace(/^.*\s([\w-]*)$/, "$1")
//                       : "";
//                     const first_name = user_name
//                       .replace(new RegExp(last_name), "")
//                       .trim();

//                     const prefilled = {
//                       given_name: first_name,
//                       family_name: last_name,
//                     };

//                     if (userResults[0].email) {
//                       prefilled.email = userResults[0].email;
//                     }
//                     if (userResults[0].address_line1) {
//                       prefilled.address_line1 = userResults[0].address_line1;
//                     }
//                     if (userResults[0].posttown) {
//                       prefilled.city = userResults[0].posttown;
//                     }
//                     if (userResults[0].postcode) {
//                       prefilled.postal_code = userResults[0].postcode;
//                     }

//                     client.redirectFlows
//                       .create({
//                         description: "Payment",
//                         session_token: "dummy_session_token",
//                         success_redirect_url:
//                           "https://developer.gocardless.com/example-redirect-uri/",
//                         prefilled_customer: prefilled,
//                       })
//                       .then((redirectFlow) => {
//                         // Insert the new user account
//                         connection.query(
//                           "INSERT INTO userAccount (ownerid, flowid) VALUES (?, ?)",
//                           [resID[0].id, redirectFlow.id],
//                           (error, insertResults, fields) => {
//                             if (error) throw error;
//                           }
//                         );
//                       });
//                   }
//                 );
//               }
//             }
//           );

// if (bookingRes?.length > 0) {
//   const walkerCheckQuery = `select deviceToken,userType from users where id = ?`;

//   const ownerCheckQuery = `select id,deviceToken,userType from users where api_token = ?`;

//   const walkerValues = [walkers[0]];

//   const ownerValues = [tokens];

//   const walkerRes = await queryPromise(
//     walkerCheckQuery,
//     walkerValues
//   );

//   const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
//   // console.log("ownerRes>>>", ownerRes);
//   if (ownerRes?.length > 0 && walkerRes?.length > 0) {
//     const regOwnerId = [ownerRes[0]?.deviceToken];
//     // console.log("regOwnerId",regOwnerId);
//     const ownerPayload = {
//       notification: {
//         title: "Booking Submission",
//         body: "Your booking has successfully submitted. A dog walker will soon accept your booking.",
//         mutable_content: true,
//         sound: "Tri-tone",
//         image: "",
//       },
//       data: {
//         url: "",
//         dl: "",
//       },
//     };

//     sendGlobalNotification(
//       regOwnerId,
//       ownerPayload,
//       ownerRes[0]?.id,
//       walkerValues,
//       insertId,
//       "owner"
//     );

//     const regWalkerId = [walkerRes[0]?.deviceToken];
//     // console.log("regWalkerId",regWalkerId);
//     const walkerPayload = {
//       notification: {
//         title: "New Booking Invitation.",
//         body: `You have been invited for a new booking. Please check the details & confirm. (${bookingDays
//           ?.flat()
//           ?.map((item) => item?.bookingDate)
//           ?.join(",")})`,
//         mutable_content: true,
//         sound: "Tri-tone",
//         image: "",
//       },
//       data: {
//         url: "",
//         dl: "",
//       },
//     };

//     sendGlobalNotification(
//       regWalkerId,
//       walkerPayload,
//       ownerRes[0]?.id,
//       walkerValues,
//       insertId,
//       "walker"
//     );

//               // if (mandateRes.length > 0) {
//                 if (mandId) {
//                 res.status(200).json({
//                   code: 202,
//                   code_status: 200,
//                   status: true,
//                   mandate: mandId,
//                   paymentid: insertId,
//                 });
//               } else {
//                 res.status(200).json({
//                   code: 200,
//                   code_status: 200,
//                   status: true,
//                   // link: "https://pay-sandbox.gocardless.com/AL000041C61765",
//                   link: "https://gocardless.com/",
//                   paymentid: insertId,
//                 });
//               }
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
//         res.status(200).json({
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

const create_booking = async (req, res) => {
  try {
    const {
      bookingType,
      bookingValue,
      bookingDetails,
      bookingDay,
      bookingEndDate,
      reoccuringStartDate,
      isEveryWeek,
      bookingStartDate,
      walkers,
    } = req.body;

    const formattedBookingStartDate = formatDate(bookingStartDate);
    const formattedBookingEndDate = formatDate(bookingEndDate);

    const tokens = req.headers.authorization?.split(" ")[1];
    const resToken = await tokenChecker(req.headers.authorization);

    if (!resToken) {
      return res.status(401).json({
        code: 401,
        code_status: 401,
        status: false,
        message: "Unauthorized: Missing bearer token",
      });
    }

    const query = "SELECT id FROM users WHERE api_token = ?";
    const resID = await queryPromise(query, [tokens]);

    if (!resID || resID.length === 0) {
      return res.status(404).json({
        code: 404,
        status: false,
        message: "User not found",
      });
    }

    const { id: userId } = resID[0];

    const mandateQuery = "SELECT * FROM userAccount WHERE ownerid = ?";
    const mandateRes = await queryPromise(mandateQuery, [userId]);
    const mandId = mandateRes[0]?.mandateid;

    // Check if user already has a booking on that day
    const ExistingData = bookingDetails?.map(async (item) => {
      const [day, month, year] = item.bookingDate.split("-");
      const formattedDate = `${year}-${month}-${day}`;
      const bookingExistQuery = `
        SELECT * FROM booking_details 
        INNER JOIN booking_master 
        ON booking_master.bookingId = booking_details.bookingId 
        WHERE booking_details.userId = ? 
        AND bookingDate = ? 
        AND isDeleted = 0 
        AND booking_master.bookingType = ?`;
      return queryPromise(bookingExistQuery, [
        userId,
        formattedDate,
        bookingType,
      ]);
    });

    const checkRes = await Promise.all(ExistingData);
    const unavailableDay = bookingDetails.filter(
      (_, index) => checkRes[index]?.length
    );
    const availableDay = bookingDetails.filter(
      (_, index) => !checkRes[index]?.length
    );

    // if (unavailableDay.length > 0) {
    //   return res.status(200).json({
    //     code: 501,
    //     code_status: 203,
    //     status: false,
    //     message: `You already have existing/pending ${
    //       bookingType === "Normals"
    //         ? `recurring booking(s) for the weekday :`
    //         : `booking(s) on :`
    //     } (${unavailableDay
    //       .map((item) =>
    //         bookingType === "Normals" ? item?.bookingDay : item?.bookingDate
    //       )
    //       .join(",")})`,
    //   });
    // }

    // Generate unique booking ID
    const unixTimestamp = Math.floor(new Date().getTime() / 1000);
    const modifiedDgBookingId = `dg${unixTimestamp}`;

    // Insert booking into master_booking table
    const bookingMasterQuery = `
      INSERT INTO booking_master (
        dgBookingId, userId, bookingType, bookingValue, 
        isEveryWeek, bookingStartDate, bookingEndDate, status, createdOn
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const masterValues = [
      modifiedDgBookingId,
      userId,
      bookingType,
      bookingValue,
      isEveryWeek,
      formattedBookingStartDate,
      formattedBookingEndDate,
      1,
      unixTimestamp,
    ];
    const masterResult = await queryPromise(bookingMasterQuery, masterValues);

    if (masterResult?.insertId > 0) {
      const bookingDays = createBookingHelper(
        bookingType,
        availableDay.length > 0 ? availableDay : bookingDetails,
        masterResult.insertId,
        userId,
        unixTimestamp
      );

      // If no mandate ID, create a new userAccount and provide GoCardless payment link
      if (!mandId) {
        const userQuery = "SELECT * FROM users WHERE id = ? LIMIT 1";
        const userDetails = await queryPromise(userQuery, [userId]);
        const session_token = userDetails[0].email;
        // console.log(session_token);

        const user_name = userDetails[0].name.trim();
        const last_name = user_name.includes(" ")
          ? user_name.replace(/^.*\s([\w-]*)$/, "$1")
          : "";
        const first_name = user_name.replace(new RegExp(last_name), "").trim();

        const prefilled = {
          given_name: first_name,
          family_name: last_name,
          email: userDetails[0].email || "",
          address_line1: userDetails[0].address_line1 || "",
          city: userDetails[0].posttown || "",
          postal_code: userDetails[0].postcode || "",
        };

        const redirectFlow = await client.redirectFlows.create({
          description: "Payment",
          session_token: session_token,
          success_redirect_url:
            "https://dgserver.naxtre.com/dogwalker/public/api/redirectcustomer",
          prefilled_customer: prefilled,
        });

        // const insertUserAccountQuery =
        //   "INSERT INTO userAccount (ownerid, flowid) VALUES (?, ?)";
        // await queryPromise(insertUserAccountQuery, [userId, redirectFlow.id]);
        // console.log(">>>>",redirectFlow)
        // First, try to update the existing row
        const updateQuery = `
    UPDATE userAccount 
    SET flowid = ? 
    WHERE ownerid = ?
`;
        const updateResult = await queryPromise(updateQuery, [
          redirectFlow.id,
          userId,
        ]);

        // If no rows were updated, insert a new row
        if (updateResult.affectedRows === 0) {
          const insertQuery = `
        INSERT INTO userAccount (ownerid, flowid) 
        VALUES (?, ?)
    `;
          await queryPromise(insertQuery, [userId, redirectFlow.id]);
        }

        return res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          link: redirectFlow.redirect_url,
          paymentid: masterResult.insertId,
        });
      }

      // If mandate ID exists, proceed with the booking
      const ownerWalkerMappingQuery = `
        INSERT INTO owner_walker_mapping (
          ownerId, walkerId, bookingId, status, created_at
        ) VALUES (?, ?, ?, ?, ?)`;
      const ownerWalkerValues = [
        userId,
        walkers?.join(","),
        masterResult.insertId,
        1,
        new Date(),
      ];
      await queryPromise(ownerWalkerMappingQuery, ownerWalkerValues);

      // Insert into booking_details and booking_payments
      const detailsQuery = bookingDays?.flat()?.map(async (item) => {
        const bookingDetailsQuery = `
          INSERT INTO booking_details (
            bookingId, userId, serviceId, serviceName, rate, numOfDogs, subTotal,
            bookingDate, bookingDay, pickup, dropOff, dogsid, createdOn
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const detailsValues = [
          masterResult.insertId,
          userId,
          item.serviceId,
          item.serviceName,
          item.rate,
          item.numOfDogs,
          item.subTotal,
          item.bookingDate,
          item.bookingDay,
          item.pickup,
          item.dropOff,
          Array.isArray(item.dogsid) ? item.dogsid.join(",") : item.dogsid,
          unixTimestamp,
        ];
        await queryPromise(bookingDetailsQuery, detailsValues);

        const bookingPaymentsQuery = `
          INSERT INTO booking_payments (
            bookingId, userId, amount, bookingStartDate, bookingEndDate, createdOn
          ) VALUES (?, ?, ?, ?, ?, ?)`;
        const paymentsValues = [
          masterResult.insertId,
          userId,
          item.subTotal,
          item.bookingDate,
          item.bookingDate,
          unixTimestamp,
        ];
        return queryPromise(bookingPaymentsQuery, paymentsValues);
      });

      await Promise.all(detailsQuery);

      if (detailsQuery) {
        const walkerCheckQuery = `select deviceToken,userType from users where id = ?`;

        const ownerCheckQuery = `select id,deviceToken,userType from users where api_token = ?`;

        const walkerValues = [walkers[0]];

        const ownerValues = [tokens];

        const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

        const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
        // console.log("ownerRes>>>", ownerRes);
        if (ownerRes?.length > 0 && walkerRes?.length > 0) {
          const regOwnerId = [ownerRes[0]?.deviceToken];
          // console.log("regOwnerId",regOwnerId);
          const ownerPayload = {
            notification: {
              title: "Booking Submission",
              body: "Your booking has successfully submitted. A dog walker will soon accept your booking.",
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
            ownerRes[0]?.id,
            walkerValues,
            masterResult.insertId,
            "owner"
          );

          const regWalkerId = [walkerRes[0]?.deviceToken];
          // console.log("regWalkerId",regWalkerId);
          const walkerPayload = {
            notification: {
              title: "New Booking Invitation.",
              body: `You have been invited for a new booking. Please check the details & confirm. (${bookingDays
                ?.flat()
                ?.map((item) => item?.bookingDate)
                ?.join(",")})`,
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
            ownerRes[0]?.id,
            walkerValues,
            masterResult.insertId,
            "walker"
          );

          return res.status(200).json({
            code: 202,
            code_status: 200,
            status: true,
            mandate: mandId,
            paymentid: masterResult.insertId,
          });
        }
      }
    }
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      message: error.message,
    });
  }
};

const getAddress = async (req, res, next) => {
  try {
    const { postcode } = req.body;
    const apiKey = "2bd2adfcebf540468bbd56773826b931";
    const apiUrl = `https://api.opencagedata.com/geocode/v1/json?q=${postcode}&key=${apiKey}`;

    const response = await axios.get(apiUrl);

    if (
      response.data &&
      response.data.results &&
      response.data.results.length > 0
    ) {
      const result = response.data.results[0];

      // Define the UTM projection parameters for your specific zone
      const utmProjection =
        "+proj=utm +zone=33 +ellps=WGS84 +datum=WGS84 +units=m +no_defs";

      // Convert latitude and longitude to UTM coordinates
      const utmCoordinates = proj4(utmProjection, [
        result.geometry.lng,
        result.geometry.lat,
      ]);
      const addressInfo = {
        summaryline: result.formatted,
        subbuildingname: result.components.sub_building || "",
        buildingname: result.components.building || "",
        number: result.components.number || "",
        premise: `${result.components.sub_building || ""} ${
          result.components.number || ""
        } ${result.components.road || ""}`,
        street: result.components.road || "",
        posttown: result.components.city || "",
        county: result.components.country,
        postcode: result.components.postcode || "",
        latitude: result.geometry.lat || "",
        longitude: result.geometry.lng || "",
        grideasting: utmCoordinates[0] || "",
        gridnorthing: utmCoordinates[1] || "",
        dependentlocality: result.components.suburb || "",
      };

      res.json({
        success: 1,
        addresses: [addressInfo],
      });
    } else {
      res.json({
        success: 0,
        message: "No address found for the given postcode",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: 0,
      message: "Internal server error",
    });
  }
};
// upcoming overnight data

const upcomingOvernight = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { upcoming_data: "" },
      });
    }
    const date = moment().format("YYYY-MM-DD");
    const query = `select booking_details.bookingDate,booking_details.serviceName, booking_details.serviceId,booking_master.bookingType
    from booking_details inner join booking_master on booking_master.bookingId = booking_details.bookingId
    inner join users on users.id = booking_details.userId where booking_details.isDeleted = 0  and booking_master.isCancelled = 0 
    and booking_master.bookingType = 'Overnight' and booking_details.bookingDate >= '${date}'
    and users.api_token = '${token}' order by booking_details.bookingDate asc`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: { upcoming_data: "" },
          });
        } else {
          const info = results;

          const result = {};

          info.forEach((item) => {
            const date = moment(item.bookingDate).format("YYYY-MM-DD");
            const serviceName = item.serviceName;
            const isCompleted = item.is_completed;
            const serviceId = item.serviceId;

            if (!result[date]) {
              result[date] = {};
            }

            if (!result[date][serviceName]) {
              result[date][serviceName] = 0;
            }

            result[date][serviceName] = serviceId;
            result[date]["is_completed"] = isCompleted;
          });
          // console.log(results.length);
          const finalResult = {
            upcoming_data: result,
          };
          res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: finalResult,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: "Error fetching users",
    });
  }
};

// insert payment credentials
const insertPaymentCredentials = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "invalidToken",
      });
    }

    const { flowid, mandateid, customerid } = req.body;
    const created_at = new Date();
    const query1 = `select id from users where api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    const query = `INSERT into userAccount (flowid, mandateid, customerid, created_at , ownerid) value (?,?,?,?,?)`;
    const val = [flowid, mandateid, customerid, created_at, queryRes1[0].id];
    const queryRes = await queryPromise(query, val);

    res.json({
      code: 200,
      status: true,
      code_status: 200,
      message: "Submitted successfully",
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: error?.message,
    });
  }
};

// update payment credentials
const paymentCredentials = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "invalidToken",
      });
    }

    const { flowid, mandateid, customerid } = req.body;
    const updated_at = new Date();
    const query1 = `select id from users where api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);
    const query = `update userAccount set flowid = ?, mandateid = ?, customerid = ?, updated_at = ?  where ownerid = ?`;
    const val = [flowid, mandateid, customerid, updated_at, queryRes1[0].id];
    const queryRes = await queryPromise(query, val);

    // Continue with your commission submission logic here
    res.json({
      code: 200,
      status: true,
      code_status: 200,
      message: "Updated successfully",
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: error?.message,
    });
  }
};

// get credentials
const getPaymentCredentials = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "invalidToken",
      });
    }

    const query1 = `select id from users where api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    const query = `select  flowid, mandateid, customerid from userAccount where ownerid = ?`;
    const val = [queryRes1[0].id];
    const queryRes = await queryPromise(query, val);

    // Continue with your commission submission logic here
    res.json({ code: 200, status: true, code_status: 200, data: queryRes[0] });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: error?.message,
    });
  }
};

// upload pic
const uploadPic = async (req, res) => {
  try {
    const profilePicture = req.body.profilePicture;
    // console.log(profilePicture);

    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: false,
        code_status: 200,
        message: "invalidToken",
      });
    }

    const query1 = "SELECT id, email FROM users WHERE api_token = ?";
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    if (queryRes1.length === 0) {
      return res.status(401).json({
        code: 200,
        status: false,
        code_status: 200,
        message: "User not found",
      });
    }

    const id = queryRes1[0].id;
    const email = queryRes1[0].email;

    const query =
      "UPDATE users SET thumbProfilePicture = ?, profilePicture = ? WHERE id = ?";
    connection.query(
      query,
      [profilePicture, profilePicture, id],
      (error, results) => {
        if (error) {
          res.status(500).json({
            code: 500,
            status: false,
            code_status: 203,
            message: "Some issue occurred in updating Profile picture",
          });
        } else {
          res.status(201).json({
            code: 201,
            status: true,
            code_status: 200,
            message: "Profile picture successfully updated",
          });
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// my_client
const my_client = async (req, res) => {
  try {
    const { latitude, id, longitude } = req.body;

    // Validating Walker is Login-Active
    const walkerDetail = await queryPromise(
      "SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE id = ?",
      [id]
    );

    if (!walkerDetail[0]) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "data not found",
      });
    }

    const walkerLoginStatus = walkerDetail[0]?.walker_login_status;

    if (walkerLoginStatus !== "enabled") {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "Account is temporarily disabled",
      });
    }

    // Fetching client data
    const data = await queryPromise(
      "SELECT DISTINCT ownerId FROM owner_walker_mapping WHERE walkerId = ?",
      [id]
    );

    if (data?.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "data not found",
      });
    }

    const usersIDs = data?.map((item) => item.ownerId);

    const userData = await queryPromise(
      "SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at, DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') as updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE id IN (?) ORDER BY name ASC",
      [usersIDs]
    );

    const resultData = [];

    for (const userDetails of userData) {
      const thisClientId = userDetails?.id;

      const dogs_dd_result = await queryPromise(
        "SELECT dogPic,count(id) as count  FROM dogs WHERE dogOwnerId = ? AND isDeleted = 0 LIMIT 1",
        [thisClientId]
      );
      const profilePicture =
        dogs_dd_result && dogs_dd_result[0] ? dogs_dd_result[0]?.dogPic : "";
      const dogCount = dogs_dd_result[0]?.count;
      const foundNote_result = await queryPromise(
        "SELECT note_text FROM users_notes WHERE note_user_id = ? AND about_user_id = ? LIMIT 1",
        [id, thisClientId]
      );
      const walkerNotes =
        foundNote_result && foundNote_result[0]
          ? foundNote_result[0]?.note_text
          : "";

      const dogsData = await queryPromise(
        "SELECT dogName FROM dogs WHERE dogOwnerId = ? AND isDeleted = 0",
        [thisClientId]
      );

      const dogsDatas = await queryPromise(
        "SELECT * FROM dogs WHERE dogOwnerId = ? AND isDeleted = 0",
        [thisClientId]
      );

      let dogsName = "";
      dogsData.forEach((dog) => {
        dogsName += dog?.dogName + ",";
      });

      dogsName = dogsName?.slice(0, -1);

      let latFrom = 0;
      let lonFrom = 0;

      if (latitude) {
        latFrom = parseFloat(latitude);
      }

      if (longitude) {
        lonFrom = parseFloat(longitude);
      }

      if (userDetails?.longitude && userDetails?.longitude !== "null") {
        lonTo = parseFloat(userDetails?.longitude);
      }

      if (userDetails?.latitude && userDetails?.latitude !== "null") {
        latTo = parseFloat(userDetails?.latitude);
      }

      const latDelta = latTo - latFrom;
      const lonDelta = lonTo - lonFrom;
      const angle =
        2 *
        Math.asin(
          Math.sqrt(
            Math.pow(Math.sin(latDelta / 2), 2) +
              Math.cos(latFrom) *
                Math.cos(latTo) *
                Math.pow(Math.sin(lonDelta / 2), 2)
          )
        );
      const earthRadius = 3959;
      const distance = Math.round(angle * earthRadius * 100) / 100;

      resultData.push({
        dogscount: dogCount,
        userdata12: {
          ...userDetails,
          profilePicture,
          walker_notes: walkerNotes,
          dog_details: dogsDatas,
        },
        dog_name: dogsName,
        distance1: distance,
      });
    }

    if (resultData?.length > 0) {
      return res
        .status(200)
        .json({ code: 200, status: true, code_status: 200, data: resultData });
    } else {
      return res.status(200).json({
        code: 500,
        status: false,
        code_status: 203,
        message: "data not found",
      });
    }
  } catch (error) {
    console.error("Error in processing request:", error);
    res.status(500).json({
      code: 500,
      code_status: 202,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// view client order

const view_client_order = async (req, res) => {
  try {
    const { latitude, walkerId, longitude } = req.body;

    const query = `SELECT booking_details.userId, booking_details.bookingId, booking_details.dogsid
      FROM booking_details
      INNER JOIN owner_walker_mapping ON booking_details.bookingId = owner_walker_mapping.bookingId
      WHERE owner_walker_mapping.walkerId = ? group by bookingId;`;

    const val = [walkerId];
    const bookingResult = await queryPromise(query, [val]);

    if (bookingResult?.length > 0) {
      const data = [];

      for (const booking of bookingResult) {
        const userData = {
          bookingId: booking?.bookingId,
          userId: booking?.userId,
          dogdetails: [],
          distance1: null,
        };

        const dogIds =
          booking?.dogsid && booking?.dogsid?.trim() !== ""
            ? booking?.dogsid?.split(",")
            : [];

        for (const dogId of dogIds) {
          if (dogId?.trim() !== "") {
            const dogResult = await new Promise((resolve, reject) => {
              connection.query(
                "SELECT * FROM dogs WHERE id = ?",
                [dogId],
                (error, result) => {
                  if (error) {
                    reject(error);
                  } else {
                    resolve(result[0]);
                  }
                }
              );
            });

            const dog = {
              dogId: dogResult?.id,
              dogName: dogResult?.dogName,
              breed: dogResult?.breed,
            };
            userData.dogdetails.push(dog);
          }
        }

        // Extracting user details and initializing latTo and lonTo
        const users = `select * from users where id = ?`;
        const user1 = [booking?.userId];
        const userDetails = await queryPromise(users, user1);

        let latTo = 0;
        let lonTo = 0;

        if (userDetails[0]?.latitude && userDetails[0]?.latitude !== "null") {
          latTo = parseFloat(userDetails[0]?.latitude);
        }

        if (userDetails[0]?.longitude && userDetails[0]?.longitude !== "null") {
          lonTo = parseFloat(userDetails[0]?.longitude);
        }

        // Calculating distance using Haversine formula
        const earthRadius = 3959; // Radius of Earth in miles
        const latDelta = (latTo - parseFloat(latitude)) * (Math.PI / 180);
        const lonDelta = (lonTo - parseFloat(longitude)) * (Math.PI / 180);

        const a =
          Math.sin(latDelta / 2) * Math.sin(latDelta / 2) +
          Math.cos(parseFloat(latitude) * (Math.PI / 180)) *
            Math.cos(latTo * (Math.PI / 180)) *
            Math.sin(lonDelta / 2) *
            Math.sin(lonDelta / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        const distance = earthRadius * c;

        userData.distance1 = Math.round(distance * 100) / 100;
        data.push(userData);
      }

      return res.json({ code: 200, code_status: 200, status: true, data });
    } else {
      return res.json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Data not found",
      });
    }
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// check booking invites
const checkInvites = async (req, res) => {
  try {
    const walkerID = req.body.walkerID;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "invalidToken",
      });
    }
    const query = `SELECT COUNT(DISTINCT na.bookingid) as count
    FROM notificationapi na
    JOIN booking_master bm ON na.bookingid = bm.bookingId
    JOIN booking_details  ON na.bookingid = booking_details.bookingId
    WHERE bm.isCancelled = 0
      AND na.title like 'New Booking Invitation.'
      AND na.is_deleted = 0
      and booking_details.isAccepted = 0
      AND na.userid = ?`;
    const val = [walkerID];
    const results = await queryPromise(query, val);

    const count = results[0]?.count;

    if (count > 0) {
      return res
        .status(200)
        .json({ code: 200, code_status: 200, status: true, invite: 1 });
    } else {
      return res
        .status(200)
        .json({ code: 200, code_status: 200, status: true, invite: 0 });
    }
  } catch (error) {
    console.error("Error in checkInvites:", error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// holiday calender
const holidays_calendar = async (req, res) => {
  try {
    const { id } = req.body;
    const query = `SELECT holiday_date, COUNT(hol_id) AS walkers_count
                   FROM walkers_holidays
                   WHERE walker_id = ?
                     AND isDeleted = 0
                   GROUP BY holiday_date`;
    const val = [id];
    const queryRes = await queryPromise(query, val);

    if (queryRes?.length <= 0) {
      return res.status(200).json({
        code: 200,
        status: false,
        code_status: 204,
        message: "No holiday found for any walker",
      });
    }

    const responseData = queryRes?.map((row) => ({
      date: new Date(row?.holiday_date + " UTC").toISOString().split("T")[0],
      count: row?.walkers_count,
    }));

    res.status(200).json({
      code: 200,
      status: true,
      code_status: 200,
      data: responseData,
    });
  } catch (error) {
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// my_holidayCalender
const myHolidays_calendar = async (req, res) => {
  try {
    const { id } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        message: "invalidToken",
      });
    }

    const query = `SELECT holiday_date, COUNT(hol_id) AS walkers_count
                   FROM walkers_holidays
                   WHERE walker_id = ?
                     AND isDeleted = 0
                   GROUP BY holiday_date`;
    const val = [id];
    const queryRes = await queryPromise(query, val);

    // Check if there are no holidays found
    if (queryRes?.length <= 0) {
      return res.status(200).json({
        code: 500,
        status: false,
        code_status: 204,
        message: "No holiday found for you",
      });
    }

    // Transform the query result to the desired response format
    const responseData = {};
    // queryRes?.forEach((row) => {

    //   const date = row?.holiday_date?.toISOString()?.split("T")[0];
    //   responseData[date] = row?.walkers_count;
    // });
    queryRes?.forEach((row) => {
      const originalDate = row?.holiday_date;

      // Checking if the originalDate exists before proceeding
      if (originalDate) {
        // Creating a new Date object and adding one day
        const modifiedDate = new Date(originalDate);
        modifiedDate.setDate(modifiedDate.getDate());

        // Formatting the modifiedDate to get the correct date string
        const date = modifiedDate.toISOString().split("T")[0];

        responseData[date] = row?.walkers_count;
      }
    });

    // Send the response
    res.status(200).json({
      code: 200,
      status: true,
      code_status: 200,
      data: responseData,
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ code: 500, status: false, message: error?.message });
  }
};

// add holidays

const add_Holidays = async (req, res) => {
  try {
    const holiday_dates = [...new Set(req.body.dates)];
    const walker_id = req.body.id;

    const selectQuery =
      "SELECT * FROM walkers_holidays WHERE walker_id = ? AND holiday_date = ?";
    const insertQuery =
      "INSERT INTO walkers_holidays (walker_id, holiday_date) VALUES (?, ?)";

    const insertedDates = [];

    connection.beginTransaction((err) => {
      if (err) {
        throw err;
      }

      const insertPromises = holiday_dates.map((date) => {
        return new Promise((resolve, reject) => {
          connection.query(selectQuery, [walker_id, date], (err, results) => {
            if (err) {
              connection.rollback(() => reject(err));
            } else if (results.length === 0) {
              connection.query(insertQuery, [walker_id, date], (err) => {
                if (err) {
                  connection.rollback(() => reject(err));
                } else {
                  insertedDates.push(date);
                  resolve();
                }
              });
            } else {
              resolve();
            }
          });
        });
      });

      Promise.all(insertPromises)
        .then(() => {
          connection.commit((err) => {
            if (err) {
              connection.rollback(() => {
                throw err;
              });
            }

            const days_added = insertedDates.length;
            const returnedMsg =
              days_added > 0
                ? `${days_added} new days submitted for holiday`
                : "0 new days submitted for holiday";

            res.json({
              code: 200,
              code_status: 200,
              status: true,
              data: returnedMsg,
            });
          });
        })
        .catch((error) => {
          connection.rollback(() => {
            throw error;
          });
        });
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// client-order
const client_order = async (req, res) => {
  try {
    const walkerId = req.body.walkerid;
    const date = req.body.date;
    const clientOrder = req.body.client_order.join(",");

    connection.query(
      'SELECT id, walkerid, client_order, DATE_FORMAT(date, "%Y-%m-%d") as date, created_at, updated_at FROM client_order WHERE walkerid = ? AND date = ?',
      [walkerId, date],
      (err, result) => {
        if (err) {
          console.error("Error querying database: ", err);
          res.status(500).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "Something went wrong",
          });
        } else {
          const currentDate = new Date()
            ?.toISOString()
            ?.slice(0, 19)
            ?.replace("T", " ");

          if (result.length > 0) {
            // Update existing record
            connection.query(
              "UPDATE client_order SET client_order = ? WHERE walkerid = ? AND date = ?",
              [clientOrder, walkerId, date],
              (updateErr, updateResult) => {
                if (updateErr) {
                  console.error("Error updating record: ", updateErr);
                  res.status(500).json({
                    code: 500,
                    code_status: 203,
                    status: false,
                    data: "Something went wrong",
                  });
                } else {
                  res.status(200).json({
                    code: 200,
                    code_status: 200,
                    status: true,
                    data: result[0],
                  });
                }
              }
            );
          } else {
            // Insert new record
            connection.query(
              "INSERT INTO client_order (client_order, walkerid, date, updated_at, created_at) VALUES (?, ?, ?, ?, ?)",
              [clientOrder, walkerId, date, currentDate, currentDate],
              (insertErr, insertResult) => {
                if (insertErr) {
                  console.error("Error inserting record: ", insertErr);
                  res.status(500).json({
                    code: 500,
                    code_status: 203,
                    status: false,
                    data: "Something went wrong",
                  });
                } else {
                  res.status(200).json({
                    code: 200,
                    code_status: 200,
                    status: true,
                    data: {
                      client_order: clientOrder,
                      walkerid: walkerId,
                      date: date,
                      updated_at: currentDate,
                      created_at: currentDate,
                      id: insertResult.insertId,
                    },
                  });
                }
              }
            );
          }
        }
      }
    );
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Notification new

const notifications_new = async (req, res) => {
  try {
    const walkerId = req.body.userid;

    const query1 = `
    SELECT 
      notificationapi.id, 
      notificationapi.userid, 
      notificationapi.walkerid, 
      notificationapi.ownerid, 
      notificationapi.bookingid, 
      notificationapi.admin_notificationID, 
      notificationapi.type, 
      notificationapi.title, 
      notificationapi.content, 
      notificationapi.is_deleted,
      DATE_FORMAT(notificationapi.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
      DATE_FORMAT(notificationapi.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at,
      booking_master.bookingId, 
      booking_master.dgBookingId, 
      booking_master.userId, 
      booking_master.bookingType, 
      booking_master.isEveryWeek, 
      DATE_FORMAT(booking_master.bookingStartDate, '%Y-%m-%d') as bookingStartDate,
      DATE_FORMAT(booking_master.bookingEndDate, '%Y-%m-%d') as bookingEndDate,
      booking_master.status, 
      booking_master.bookingValue,
      booking_master.remarks, 
      booking_master.booking_discount, 
      booking_master.discount_type, 
      booking_master.isOrderComplete, 
      booking_master.isCancelled, 
      booking_master.createdOn, 
      booking_master.updatedOn, 
      booking_master.manual_flag,
      owner.name as ownername ,
      walker.name as walkername,
      booking_details.serviceName as servicenames
    FROM notificationapi
    LEFT JOIN booking_master ON booking_master.bookingId = notificationapi.bookingid
    JOIN users AS owner ON owner.id = notificationapi.ownerid
    JOIN users AS walker ON walker.id = notificationapi.userid
    JOIN booking_details ON booking_details.bookingId = notificationapi.bookingid
    WHERE 
      notificationapi.userid = ?
      AND notificationapi.title like 'New Booking Invitatio%'
      AND notificationapi.is_deleted = 0
      AND booking_master.isCancelled = 0
      and booking_details.isAccepted = 0
    GROUP BY notificationapi.id
    ORDER BY notificationapi.id DESC`;

    const val1 = [walkerId];
    const invite_data = await queryPromise(query1, val1);

    const query2 = `
    SELECT 
      notificationapi.id, 
      notificationapi.userid, 
      notificationapi.walkerid, 
      notificationapi.ownerid, 
      notificationapi.bookingid, 
      notificationapi.admin_notificationID, 
      notificationapi.type, 
      notificationapi.title, 
      notificationapi.content, 
      notificationapi.is_deleted,
      DATE_FORMAT(notificationapi.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
      DATE_FORMAT(notificationapi.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at,
      booking_master.bookingId, 
      booking_master.dgBookingId, 
      booking_master.userId, 
      booking_master.bookingType, 
      booking_master.isEveryWeek, 
      DATE_FORMAT(booking_master.bookingStartDate, '%Y-%m-%d') as bookingStartDate,
      DATE_FORMAT(booking_master.bookingEndDate, '%Y-%m-%d') as bookingEndDate,
      booking_master.status, 
      booking_master.bookingValue,
      booking_master.remarks, 
      booking_master.booking_discount, 
      booking_master.discount_type, 
      booking_master.isOrderComplete, 
      booking_master.isCancelled, 
      booking_master.createdOn, 
      booking_master.updatedOn, 
      booking_master.manual_flag,
      owner.name as ownername ,
      walker.name as walkername,
      booking_details.serviceName as servicenames
    FROM notificationapi
    LEFT JOIN booking_master ON booking_master.bookingId = notificationapi.bookingid
    JOIN users AS owner ON owner.id = notificationapi.ownerid
    JOIN users AS walker ON walker.id = notificationapi.userid
    JOIN booking_details ON booking_details.bookingId = notificationapi.bookingid
    WHERE 
      notificationapi.userid = ?
      AND notificationapi.title <> 'New Booking Invitation.'
      AND notificationapi.is_deleted = 0
      AND booking_master.isCancelled = 0
    GROUP BY notificationapi.id
    ORDER BY notificationapi.id DESC`;

    const val2 = [walkerId];
    const booking_data = await queryPromise(query2, val2);

    if (invite_data?.length === 0 && booking_data?.length === 0) {
      // No data found
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 204,
        message: "Data not found",
      });
    }
    // Construct the final response object
    const currentDate = new Date()?.toISOString()?.split("T")[0]; // Get current date in YYYY-MM-DD format
    const response = {
      code: 200,
      status: true,
      code_status: 200,
      invite_data: invite_data?.map((data) =>
        formatInviteData(data, currentDate)
      ),
      booking_data: booking_data?.map((data) =>
        formatBookingData(data, currentDate)
      ),
    };

    res.status(200).json(response);
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// Helper function to format invite_data
const formatInviteData = (data, currentDate) => {
  return {
    id: data?.id,
    userid: data?.userid,
    walkerid: data?.walkerid,
    ownerid: data?.ownerid,
    bookingid: data?.bookingid,
    admin_notificationID: data?.admin_notificationID,
    type: data?.type,
    title: data?.title,
    content: data?.content,
    is_deleted: data?.is_deleted,
    created_at: data?.created_at,
    updated_at: data?.updated_at,
    bookingId: data?.bookingId,
    dgBookingId: data?.dgBookingId,
    userId: data?.userId,
    bookingType: data?.bookingType,
    isEveryWeek: data?.isEveryWeek,
    bookingStartDate: data?.bookingStartDate,
    bookingEndDate: data?.bookingEndDate,
    status: data?.status,
    bookingValue: data?.bookingValue,
    remarks: data?.remarks,
    booking_discount: data?.booking_discount,
    discount_type: data?.discount_type,
    isOrderComplete: data?.isOrderComplete,
    isCancelled: data?.isCancelled,
    createdOn: data?.createdOn,
    updatedOn: data?.updatedOn,
    manual_flag: data?.manual_flag,
    notification_type: "booking",
    ownername: data?.ownername,
    walkername: data?.walkername,
    created: currentDate,
    servicenames: data?.servicenames,
    ownername1: { name: data?.ownername },
    walkername1: { name: data?.walkername },
  };
};

// Helper function to format booking_data
const formatBookingData = (data, currentDate) => {
  return {
    id: data?.id,
    userid: data?.userid,
    walkerid: data?.walkerid,
    ownerid: data?.ownerid,
    bookingid: data?.bookingid,
    admin_notificationID: data?.admin_notificationID,
    type: data?.type,
    title: data?.title,
    content: data?.content,
    is_deleted: data?.is_deleted,
    created_at: data?.created_at,
    updated_at: data?.updated_at,
    bookingId: data?.bookingId,
    dgBookingId: data?.dgBookingId,
    userId: data?.userId,
    bookingType: data?.bookingType,
    isEveryWeek: data?.isEveryWeek,
    bookingStartDate: data?.bookingStartDate,
    bookingEndDate: data?.bookingEndDate,
    status: data?.status,
    bookingValue: data?.bookingValue,
    remarks: data?.remarks,
    booking_discount: data?.booking_discount,
    discount_type: data?.discount_type,
    isOrderComplete: data?.isOrderComplete,
    isCancelled: data?.isCancelled,
    createdOn: data?.createdOn,
    updatedOn: data?.updatedOn,
    manual_flag: data?.manual_flag,
    notification_type: "booking",
    ownername: data?.ownername,
    walkername: data?.walkername,
    created: currentDate,
    servicenames: data?.servicenames,
    ownername1: { name: data?.ownername },
    walkername1: { name: data?.walkername },
  };
};

// booking_summary

const booking_summary = async (req, res) => {
  try {
    // Set the timezone (you may need to adjust this based on your requirements)
    await queryPromise('SET time_zone = "Europe/London"', []);

    const [notificationCount] = await queryPromise(
      "SELECT COUNT(*) as count FROM notificationapi WHERE id = ?",
      [req.body.notificationId]
    );

    if (notificationCount.count > 0) {
      const [notificationData] = await queryPromise(
        "SELECT * FROM notificationapi WHERE id = ?",
        [req.body.notificationId]
      );

      const [bookingData] = await queryPromise(
        'SELECT bookingId, dgBookingId, userId, bookingType, isEveryWeek, DATE_FORMAT(bookingStartDate, "%Y-%m-%d") as bookingStartDate, DATE_FORMAT(bookingEndDate, "%Y-%m-%d") as bookingEndDate, status, bookingValue, remarks, booking_discount, discount_type, isOrderComplete, isCancelled, createdOn, updatedOn, manual_flag FROM booking_master WHERE bookingId = ? AND userId = ?',
        [notificationData.bookingid, notificationData.ownerid]
      );

      const bookingDetails = await queryPromise(
        'SELECT uniqueId, bookingId, userId, serviceId, serviceName, rate, booking_amt, numOfDogs, dogsid, subTotal, DATE_FORMAT(bookingDate, "%Y-%m-%d") as bookingDate, bookingDay, pickup, dropOff, isFulfilled, createdPaymentId, booking_discount, discount_type, isDeleted, createdOn, is_completed, advanced_discount_id FROM booking_details WHERE bookingId = ? AND isDeleted = 0 ORDER BY bookingDate ASC',
        [notificationData.bookingid]
      );

      if (bookingDetails?.length > 0) {
        for (const value of bookingDetails) {
          const date = new Date(value?.bookingDate);

          // Change the delimiter in the date format to '-'
          value.bookingDate = date
            ?.toLocaleDateString("en-GB", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            })
            .replace(/\//g, "-");

          const dogsId = value?.dogsid;
          const dogArray = dogsId?.split(",");

          let dogNames = "";
          for (const dogId of dogArray) {
            const [dog] = await queryPromise(
              "SELECT dogName FROM dogs WHERE id = ?",
              [dogId]
            );
            dogNames += dog?.dogName + ",";
          }
          value.dog_name = dogNames?.slice(0, -1);
        }
      }

      const userDetailsResult = await queryPromise(
        "SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE id = ?",
        [notificationData?.ownerid]
      );

      const userDetails = userDetailsResult[0] || {};
      userDetails.distance = "0.00";

      if (
        req.body.latitude &&
        req.body.longitude &&
        userDetails.latitude &&
        userDetails.longitude
      ) {
        const latFrom = parseFloat(req.body.latitude) || 0;
        const lonFrom = parseFloat(req.body.longitude) || 0;
        const latTo = parseFloat(userDetails.latitude) || 0;
        const lonTo = parseFloat(userDetails.longitude) || 0;

        const latDelta = latTo - latFrom;
        const lonDelta = lonTo - lonFrom;
        const angle =
          2 *
          Math.asin(
            Math.sqrt(
              Math.pow(Math.sin(latDelta / 2), 2) +
                Math.cos(latFrom) *
                  Math.cos(latTo) *
                  Math.pow(Math.sin(lonDelta / 2), 2)
            )
          );
        const earthRadius = 3959;
        const distance = Math.round(angle * earthRadius * 100) / 100;
        userDetails.distance = distance.toFixed(2);
      } else {
        userDetails.distance = "0.00";
      }

      const [dogsDD] = await queryPromise(
        "SELECT dogPic FROM dogs WHERE dogOwnerId = ? AND isDeleted = 0 LIMIT 1",
        [notificationData?.ownerid]
      );
      // console.log("bookingData",bookingData)
      // console.log("notificationData",notificationData)
      // console.log("bookingDetails",bookingDetails)
      // console.log("userDetails",userDetails)

      userDetails.profilePicture =
        dogsDD?.dogPic || "/assets/uploadedImage/user-profile.png";

      const walkerDetails = [];
      const walkersIdArray = String(notificationData?.walkerid).split(",");

      for (const walkerId of walkersIdArray) {
        const [walkerDetails1] = await queryPromise(
          "SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list FROM users WHERE id = ?",
          [walkerId]
        );

        // if (!walkerDetails1?.profilePicture) {
        //   walkerDetails1.profilePicture =
        //     "/assets/uploadedImage/user-profile.png";
        // }

        walkerDetails.push(walkerDetails1);
      }

      if (
        bookingData &&
        notificationData &&
        bookingDetails.length > 0 &&
        userDetails
      ) {
        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: {
            bookingData: bookingData,
            Notification_data: notificationData,
            bookingDetails: bookingDetails,
            userdata: userDetails,
            walkerdetails: walkerDetails,
          },
        });
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "Wrong Data Pass",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Wrong Data Pass",
      });
    }
  } catch (error) {
    console.error(error);
    // Handle other errors
    res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      data: "Internal Server Error",
    });
  }
};

// accept booking
const acceptall = async (req, res, next) => {
  try {
    const { notificationId } = req.body;

    const query = `SELECT * FROM notificationapi WHERE id = ?`;
    values = [notificationId];
    const results = await queryPromise(query, values);
    const query2 = `SELECT ownerId,walkerId FROM owner_walker_mapping where bookingId = ?;`;
    values2 = [results[0]?.bookingid];
    const results2 = await queryPromise(query2, values2);

    // ownerName
    const query3 = `SELECT name from users where id = ?;`;
    values3 = [results2[0]?.ownerId];
    const ownerName = await queryPromise(query3, values3);

    // walkerName
    const query4 = `SELECT name from users where id = ?;`;
    values4 = [results2[0]?.walkerId];
    const walkerName = await queryPromise(query4, values4);
    // dates
    const query5 = `SELECT bookingDate,bookingId from booking_details where bookingId = ?;`;
    values5 = [results[0]?.bookingid];
    const Dates = await queryPromise(query5, values5);

    const query1 = `UPDATE booking_details 
                    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId  
                    SET booking_details.isAccepted = "1"  , booking_details.isFulfilled = '0',booking_details.booking_amt = booking_details.subTotal
                    WHERE booking_details.bookingId = ? 
                    AND booking_details.isDeleted = "0"  
                    AND booking_master.isCancelled = "0"  
                    AND booking_details.isAccepted = "0"`;

    values1 = [results[0]?.bookingid];
    const results1 = await queryPromise(query1, values1);
    console.log(values1);

    const query6 = `update notificationapi set is_deleted = 1 WHERE id = ?`;
    values6 = [notificationId];
    const results6 = await queryPromise(query6, values6);

    const numUpdated = results1.affectedRows;
    if (numUpdated) {
      const walkerCheckQuery = `select deviceToken,userType from users where id = ?`;

      const ownerCheckQuery = `select id,deviceToken,userType from users where id = ?`;

      const walkerValues = [results2[0]?.walkerId];

      const ownerValues = [results2[0]?.ownerId];

      const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

      const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);

      if (ownerRes?.length > 0 && walkerRes?.length > 0) {
        const formattedDates = Dates.map((date) => {
          return `${new Date(date.bookingDate).toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}`;
        }).join(", ");

        const regOwnerId = [ownerRes[0]?.deviceToken];
        const ownerPayload = {
          notification: {
            title: "Booking Confirmation",
            body: `Your booking has been confirmed by ${walkerName[0]?.name} for the following dates: ${formattedDates}.`,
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
          ownerRes[0]?.id,
          walkerValues,
          Dates[0].bookingId,
          "owner"
        );

        const regWalkerId = [walkerRes[0]?.deviceToken];
        // console.log(registrationIds);
        const walkerPayload = {
          notification: {
            title: "Booking Accepted",
            body: `You have accepted this booking from ${ownerName[0]?.name} on ${formattedDates}`,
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
          ownerRes[0]?.id,
          walkerValues,
          Dates[0].bookingId,
          "walker"
        );

        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: "Booking accepted successfully",
        });
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "already exist assign walker",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "already exist assign walker",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// reasign_admin
const reassign_admin = async (req, res, next) => {
  try {
    const { notificationId } = req.body;

    const query = `SELECT * FROM notificationapi WHERE id = ?`;
    const values = [notificationId];
    const results = await queryPromise(query, values);

    // Check if notification record exists
    if (!results || results?.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Wrong Data Pass",
      });
    }

    const query2 = `SELECT ownerId, walkerId FROM owner_walker_mapping WHERE bookingId = ?;`;
    const values2 = [results[0]?.bookingid];
    const results2 = await queryPromise(query2, values2);

    // ownerName
    const query3 = `SELECT name FROM users WHERE id = ?;`;
    const values3 = [results[0]?.ownerid];
    const ownerName = await queryPromise(query3, values3);

    // walkerName
    const query4 = `SELECT name FROM users WHERE id = ?;`;
    const values4 = [results[0]?.walkerid];
    const walkerName = await queryPromise(query4, values4);

    // if already assigned
    const query6 = `SELECT bookingId FROM owner_walker_mapping WHERE ownerId = ? AND bookingId = ? AND walkerassign_admin = 1;`;
    const values6 = [results[0]?.ownerid, results[0]?.bookingid];
    const existWalker = await queryPromise(query6, values6);

    if (existWalker && existWalker?.length > 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "already booking assign",
      });
    }

    // dates
    const query5 = `SELECT bookingDate, bookingId FROM booking_details WHERE bookingId = ?;`;
    const values5 = [results[0]?.bookingid];
    const Dates = await queryPromise(query5, values5);

    const query1 = `update owner_walker_mapping set walkerassign_admin = 1 , status = 0 where bookingId = ? and walkerId = ?`;

    const values1 = [results[0]?.bookingid, results[0]?.walkerid];
    const results1 = await queryPromise(query1, values1);

    const currentTimestamp = new Date();
    const formattedCurrentTimestamp = currentTimestamp
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const unixTimestamp = Math?.floor(currentTimestamp / 1000);

    const Newmessage = ` ${walkerName[0]?.name} has assigned this booking to Admin.`;

    const adminNotificationQuery = `
      INSERT INTO admin_notification (bookingid, walkerId, ownerid, assigned, title, message, createdOn, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const adminNotificationValues = [
      results[0]?.bookingid,
      results[0]?.walkerid,
      results[0]?.ownerid,
      0,
      "Booking Assigned",
      Newmessage,
      unixTimestamp,
      formattedCurrentTimestamp,
    ];

    const adminNotificationResult = await queryPromise(
      adminNotificationQuery,
      adminNotificationValues
    );

    const numUpdated = results1?.affectedRows;

    if (numUpdated > 0) {
      const query12 = `UPDATE notificationapi SET is_deleted = 1 WHERE id = ?`;
      const val12 = [notificationId];
      const queryRes12 = await queryPromise(query12, val12);

      const walkerCheckQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
      const ownerCheckQuery = `SELECT id, deviceToken, userType FROM users WHERE id = ?`;

      const walkerValues = [results[0]?.walkerid];
      const ownerValues = [results2[0]?.ownerId];

      const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);
      const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);

      if (ownerRes?.length > 0 && walkerRes?.length > 0) {
        const formattedDates = Dates.map((date) => {
          return `${new Date(date.bookingDate).toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}`;
        }).join(", ");

        const regWalkerId = [walkerRes[0]?.deviceToken];

        const walkerPayload = {
          notification: {
            title: "Booking has been assigned to Admin",
            body: `You have successfully re-assigned the booking to the admin.`,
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
          ownerRes[0]?.id,
          walkerValues,
          Dates[0]?.bookingId,
          "walker"
        );

        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: "Booking reassign to admin Successfully",
        });
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "already booking assign",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "already booking assign",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// ressignWalker
const resign_otherwalker = async (req, res, next) => {
  try {
    const { notificationId, walkersId } = req.body;

    const query = `SELECT * FROM notificationapi WHERE id = ?`;
    const values = [notificationId];
    const results = await queryPromise(query, values);
    const Oldwalker = results[0]?.walkerid;

    const ownerName = results[0]?.ownerid;
    // Check if notification record exists
    if (!results || results.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Wrong Data Pass",
      });
    }

    const query2 = `SELECT ownerId, walkerId FROM owner_walker_mapping WHERE bookingId = ?;`;
    const values2 = [results[0]?.bookingid];
    const results2 = await queryPromise(query2, values2);

    // Oldwalker
    const query3 = `SELECT name FROM users WHERE id = ?;`;
    const values3 = [results[0]?.walkerid];
    const oldWalkerName = await queryPromise(query3, values3);

    // walkerName
    const query4 = `SELECT name FROM users WHERE id = ?;`;
    const values4 = [walkersId];
    const walkerName = await queryPromise(query4, values4);

    // if already assigned
    const query6 = `SELECT walkerId FROM owner_walker_mapping WHERE bookingId = ? and walkerId = ?;`;
    const values6 = [results[0]?.bookingid, walkersId];
    const existWalker = await queryPromise(query6, values6);

    if (existWalker && existWalker.length > 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "already exist resign to walker",
      });
    }

    // dates
    const query5 = `SELECT bookingDate, bookingId FROM booking_details WHERE bookingId = ?;`;
    const values5 = [results[0]?.bookingid];
    const Dates = await queryPromise(query5, values5);

    const query1 = `UPDATE booking_details 
                    INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId 
                    INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_master.bookingId 
                    INNER JOIN users AS ownerinfo ON owner_walker_mapping.ownerId = ownerinfo.id 
                    SET owner_walker_mapping.walkerId = ?
                    WHERE booking_details.bookingId = ?  `;

    const values1 = [walkersId, results[0]?.bookingid];
    const results1 = await queryPromise(query1, values1);

    const numUpdated = results1?.affectedRows;

    if (numUpdated > 0) {
      const query8 = ` UPDATE notificationapi SET is_deleted = 1 WHERE id = ?`;
      const values8 = [notificationId];
      const results = await queryPromise(query8, values8);

      const OldwalkerCheckQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
      const walkerValues = [Oldwalker];

      const NewCheckQuery = `SELECT id, deviceToken, userType FROM users WHERE id = ?`;
      const ownerValues = [walkersId];

      const OLdwalkerRes = await queryPromise(
        OldwalkerCheckQuery,
        walkerValues
      );
      const newWalkerRes = await queryPromise(NewCheckQuery, ownerValues);

      if (newWalkerRes?.length > 0 && OLdwalkerRes?.length > 0) {
        const formattedDates = Dates.map((date) => {
          return `${new Date(date.bookingDate).toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}`;
        }).join(", ");

        const OldwalkerId = [OLdwalkerRes[0]?.deviceToken];
        const OldwalkerPayload = {
          notification: {
            title: "You have modified this booking",
            body: "You have re-assigned this booking.",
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
          ownerName,
          walkerValues,
          Dates[0]?.bookingId,
          "walker"
        );

        const NewwalkerId = [newWalkerRes[0]?.deviceToken];
        const NewwalkerPayload = {
          notification: {
            title: "New Booking Invitation.",
            body: `You have been invited for a new booking. Please check the details & confirm.`,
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
          ownerName,
          walkersId,
          Dates[0]?.bookingId,
          "walker"
        );

        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: "Booking reassign to other walker Successfully",
        });
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "already exist resign to walker",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "already exist resign to walker",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};
// reassign other walker multiple
const resign_otherwalker_walker_multi_bookings = async (req, res, next) => {
  try {
    const { bookingsToProcess, walkersId, walkerId } = req.body;
    let totalReassignedBookings = 0;
    let errorBookings = [];

    for (const bookingToProcess of bookingsToProcess) {
      const { uniqueId, bookingId, bookingDate } = bookingToProcess;

      try {
        const date = new Date().toISOString().slice(0, 19).replace("T", " ");

        const [walkerExist] = await queryPromise(
          "SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?",
          [walkerId, bookingId]
        );

        if (!walkerExist) {
          errorBookings.push({
            bookingId,
            message: "No matching record found in owner_walker_mapping table",
          });
          continue;
        }

        const ownerId = walkerExist.ownerId;

        const [bookingExist] = await queryPromise(
          "SELECT * FROM booking_details WHERE uniqueId = ?",
          [uniqueId]
        );

        if (!bookingExist) {
          errorBookings.push({
            bookingId,
            message: "No booking found for the provided uniqueId",
          });
          continue;
        }

        if (bookingExist.isDeleted === 1) {
          errorBookings.push({
            bookingId,
            message: "Booking already reassigned to admin",
          });
          continue;
        }

        const time = Math.floor(Date.now() / 1000);
        const dgBookingId = "dg" + time;

        const booking = await queryPromise(
          "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [
            dgBookingId,
            ownerId,
            "normal",
            0,
            bookingExist.subTotal,
            1,
            bookingDate,
            bookingDate,
            time,
          ]
        );

        if (booking.affectedRows === 0) {
          errorBookings.push({
            bookingId,
            message: "Error creating booking in booking_master table",
          });
          continue;
        }

        totalReassignedBookings += booking.affectedRows;

        // const accountExists = await queryPromise(
        //   'SELECT * FROM userAccount WHERE ownerid = ? AND mandateid != ""',
        //   [ownerId]
        // );

        // if (accountExists.length === 0) {
        //   errorBookings.push({ bookingId, message: "No account found for owner" });
        //   continue;
        // }

        // const mandateid = accountExists[0].mandateid;

        const insertData = {
          userId: bookingExist.userId,
          bookingId: booking.insertId,
          serviceId: bookingExist.serviceId,
          serviceName: bookingExist.serviceName,
          rate: bookingExist.rate,
          numOfDogs: bookingExist.numOfDogs,
          dogsid: bookingExist.dogsid,
          subTotal: bookingExist.subTotal,
          bookingDate: bookingExist.bookingDate,
          bookingDay: bookingExist.bookingDay,
          pickup: bookingExist.pickup,
          dropOff: bookingExist.dropOff,
          isFulfilled: bookingExist.isFulfilled,
          isDeleted: bookingExist.isDeleted,
          createdOn: bookingExist.createdOn,
          is_completed: bookingExist.is_completed,
        };

        await queryPromise("INSERT INTO booking_details SET ?", insertData);

        await queryPromise(
          "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          [ownerId, walkersId, booking.insertId, 1, date, 0, date]
        );

        await queryPromise(
          "UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND userId = ? AND bookingStartDate = ?",
          [booking.insertId, bookingId, ownerId, bookingDate]
        );

        await queryPromise(
          "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
          [uniqueId]
        );

        // Notification logic
        const currentTimestamp = new Date();
        const formattedCurrentTimestamp = currentTimestamp
          .toISOString()
          .slice(0, 19)
          .replace("T", " ");
        const unixTimestamp = Math.floor(currentTimestamp / 1000);

        const walkerNameQuery = `SELECT name FROM users WHERE id = ?`;
        const [walkerName] = await queryPromise(walkerNameQuery, [walkerId]);

        const Newmessage = `${walkerName?.name} has assigned this booking to Admin.`;

        const query8 = ` UPDATE notificationapi SET is_deleted = 1 WHERE bookingid = ? and userid = ? and title = "New Booking Invitation."`;
        const values8 = [bookingId, walkerId];
        const results = await queryPromise(query8, values8);

        const OldwalkerCheckQuery = `SELECT name as Old, deviceToken, userType FROM users WHERE id = ?`;
        const walkerValues = [walkerId];

        const NewCheckQuery = `SELECT name as new ,id, deviceToken, userType FROM users WHERE id = ?`;
        const ownerValues = [walkersId];

        const OLdwalkerRes = await queryPromise(
          OldwalkerCheckQuery,
          walkerValues
        );
        const newWalkerRes = await queryPromise(NewCheckQuery, ownerValues);

        const NewWalkerName = newWalkerRes[0].new;
        const OldWalkerName = OLdwalkerRes[0].Old;

        if (newWalkerRes?.length > 0 && OLdwalkerRes?.length > 0) {
          const OldwalkerId = [OLdwalkerRes[0]?.deviceToken];
          const OldwalkerPayload = {
            notification: {
              title: "Booking assigned to other walker",
              body: `You have assigned booking to ${NewWalkerName}.`,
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
            walkerId,
            bookingId,
            "walker"
          );

          const NewwalkerId = [newWalkerRes[0]?.deviceToken];
          const NewwalkerPayload = {
            notification: {
              title: "New Booking Invitation.",
              body: `${OldWalkerName} has assigned a booking to you`,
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
            walkersId,
            booking.insertId,
            "walker"
          );
        }
      } catch (error) {
        console.error(`Error processing booking with ID ${bookingId}:`, error);
        errorBookings.push({ bookingId, message: error.message });
        continue;
      }
    }

    // Send response after processing all bookings
    res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      data: `${totalReassignedBookings} Booking(s) reassigned to admin successfully!`,
    });
  } catch (error) {
    console.error("Error updating bookings:", error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// NOTES
const my_clients_edit_note = async (req, res, next) => {
  try {
    const { id, client_id, note_text } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: [],
      });
    }

    // Validation rules
    if (!id || !client_id || !note_text) {
      return res.status(500).json({
        code: 500,
        status: false,
        code_status: 203,
        message: "Missing required fields.",
      });
    }

    // Process the request
    const note_data = {
      note_user_id: id,
      about_user_id: client_id,
      note_text: note_text,
    };
    const query = `SELECT * FROM users_notes WHERE note_user_id = ? AND about_user_id = ?`;
    connection.query(query, [id, client_id], (error, results) => {
      if (error) {
        console.error("Error querying database: " + error.stack);
        return res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Internal server error.",
        });
      }

      if (results.length > 0) {
        // Update existing note
        const prev_note_id = results[0].note_id;
        connection.query(
          "UPDATE users_notes SET ? WHERE note_id = ?",
          [note_data, prev_note_id],
          (err) => {
            if (err) {
              console.error("Error updating note: " + err.stack);
              return res.status(500).json({
                code: 500,
                status: false,
                code_status: 500,
                message: "Internal server error.",
              });
            }
            res.status(200).json({
              code: 200,
              status: true,
              code_status: 200,
              data: "Note updated successfully!",
            });
          }
        );
      } else {
        // Insert new note
        connection.query("INSERT INTO users_notes SET ?", note_data, (err) => {
          if (err) {
            console.error("Error inserting new note: " + err.stack);
            return res.status(500).json({
              code: 500,
              status: false,
              code_status: 500,
              message: "Internal server error.",
            });
          }
          res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: "Note saved successfully!",
          });
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// WALKER_HOLIDAY
const holidays_walkers_for_day = async (req, res, next) => {
  try {
    const holidayDate = req.body.date;
    const id = req.body.id;

    // 1- Get users IDs for that day
    const sqlQuery1 = `
    SELECT walker_id
    FROM walkers_holidays
    WHERE holiday_date = ? and walker_id = ? AND isDeleted = 0;
  `;

    connection.query(sqlQuery1, [holidayDate, id], (error, results1) => {
      if (results1?.length === 0) {
        return res.status(200).json({
          code: 500,
          status: false,
          code_status: 203,
          message: "No data found",
        });
      }

      if (error) {
        console.error(error);
        return res.status(500).json({
          code: 500,
          status: false,
          code_status: 203,
          message: "Internal Server Error",
        });
      }

      const walkersIDs = results1.map((aRec) => aRec.walker_id);

      // 2- Get the users list for these IDs
      if (walkersIDs?.length > 0) {
        const sqlQuery2 = `
        SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list
        FROM users
        WHERE userType = 'dog-walker' AND id IN (?);
      `;

        connection.query(sqlQuery2, [id], (error, results2) => {
          if (results2?.length === 0) {
            return res.status(200).json({
              code: 500,
              status: false,
              code_status: 203,
              message: "No data found",
            });
          }

          if (error) {
            console.error(error);
            return res.status(500).json({
              code: 500,
              status: false,
              code_status: 203,
              message: "Internal Server Error",
            });
          }

          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            message: "Dog Walker list",
            user: results2,
          });
        });
      } else {
        return res.status(200).json({
          code: 500,
          status: false,
          code_status: 203,
          message: "No data found",
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// my booking

const my_booking = async (req, res, next) => {
  try {
    const { id } = req.body;

    const query1 = `SELECT * FROM users WHERE id = ?`;
    const val1 = [id];
    const walkerDetailRows = await queryPromise(query1, val1);

    // Check if walker is active
    if (walkerDetailRows.length > 0) {
      const walkerLoginStatus = walkerDetailRows[0]?.walker_login_status;
      if (walkerLoginStatus !== "enabled") {
        return res.status(200).json({
          code: 500,
          code_status: 202,
          status: false,
          message: "Account is temporarily disabled",
        });
      }
    }

    const query = `SELECT booking_details.bookingDate, booking_details.serviceName, booking_details.serviceId, booking_details.is_completed
      FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
      INNER JOIN users ON users.id = owner_walker_mapping.walkerId 
      WHERE booking_details.isDeleted = 0  AND booking_details.isAccepted = 1
    AND booking_master.isCancelled = 0 and users.id = '${id}'`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          return res.status(200).json({
            code: 500,
            status: false,
            code_status: 204,
            message: "data not found",
          });
        }

        const data = [];

        results.forEach((item) => {
          const date = moment(item?.bookingDate).format("YYYY-MM-DD");
          const serviceName = item?.serviceName;
          const isCompleted = item?.is_completed;
          const serviceId = item?.serviceId;
          const count = item?.serviceId;
          let existingItem = data?.find((entry) => entry?.date === date);
          if (!existingItem) {
            existingItem = { date, is_completed: isCompleted, count: count };
            data.push(existingItem);
          }

          existingItem[serviceName] = serviceId;
          // existingItem.count++;
        });

        res.status(200).json({
          code: 200,
          status: true,
          code_status: 200,
          data: data,
        });
      }
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: "Error fetching users",
    });
  }
};

// my booking listview

const my_bookings_listview = async (req, res) => {
  try {
    const { date, latitude, id, longitude } = req.body;

    // Validating Walker is Login-Active
    const walkerDetail = await queryPromise(
      "SELECT * FROM users WHERE id = ?",
      [id]
    );

    if (!walkerDetail[0]) {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: {
          data_14days: [],
          data_all: [],
        },
      });
    }

    const walkerLoginStatus = walkerDetail[0]?.walker_login_status;

    if (walkerLoginStatus !== "enabled") {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "Account is temporarily disabled",
      });
    }

    // Fetching client data
    const data = await queryPromise(
      "SELECT DISTINCT ownerId,bookingId FROM owner_walker_mapping WHERE walkerId = ?",
      [id]
    );

    const bookingData = data?.map((info) => info.bookingId);
    const bookingss = bookingData.join(",");

    if (data?.length === 0) {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: {
          data_14days: [],
          data_all: [],
        },
      });
    }

    const usersDetails = data?.map((item) => item?.ownerId);

    const userData = await queryPromise(
      "SELECT * FROM users WHERE id IN (?) ORDER BY name ASC",
      [usersDetails]
    );

    const formattedData = [];
    let updatedData;
    let updatedData1;

    const query = `
      SELECT booking_details.*, service_master.sort_order,users.*
      FROM booking_details 
      INNER JOIN service_master ON service_master.serviceId = booking_details.serviceId
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN users ON users.id = booking_details.userId
      WHERE booking_details.bookingId in (${bookingss}) 
      AND booking_details.bookingDate >= CURDATE() 
      AND booking_details.bookingDate <= DATE_ADD(CURDATE(), INTERVAL 28 DAY) 
      AND booking_details.isDeleted = 0 
      AND booking_master.isCancelled = 0 order by booking_details.bookingDate asc`;

    const bookingDetails = await queryPromise(query);

    const query5 = `
      SELECT booking_details.*, service_master.sort_order,users.*
      FROM booking_details 
      INNER JOIN service_master ON service_master.serviceId = booking_details.serviceId
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      INNER JOIN users ON users.id = booking_details.userId
      WHERE booking_details.bookingId in (${bookingss})  
      AND booking_details.bookingDate >= CURDATE() 
      AND booking_details.isDeleted = 0 
      AND booking_master.isCancelled = 0 order by booking_details.bookingDate asc`;

    const AllbookingDetails = await queryPromise(query5);

    // Fetch dog details for each booking
    const getDogDetails = async (dogIds) => {
      if (!dogIds) return [];
      const dogIdsArray = dogIds.split(",").map((id) => id.trim());
      if (dogIdsArray.length === 0) return [];
      const queryDog = `SELECT id, dogName, dogPic, breed, age FROM dogs WHERE id in (${dogIdsArray.join(
        ","
      )});`;
      return await queryPromise(queryDog);
    };

    // Process booking details for the next 14 days
    updatedData = await Promise.all(
      bookingDetails.map(async (booking) => {
        const dogDetails = await getDogDetails(booking.dogsid);
        const reoccuringDetails = await queryPromise(
          `SELECT isEveryWeek as isReoccuring FROM booking_master WHERE bookingId = ?;`,
          [booking.bookingId]
        );

        let latFrom = 0;
        let lonFrom = 0;

        if (latitude) {
          latFrom = parseFloat(latitude);
        }

        if (longitude) {
          lonFrom = parseFloat(longitude);
        }

        // Assuming userDetails.latitude and userDetails.longitude are available
        let latTo = parseFloat(booking?.latitude || 0);
        let lonTo = parseFloat(booking?.longitude || 0);

        const latDelta = latTo - latFrom;
        const lonDelta = lonTo - lonFrom;
        const angle =
          2 *
          Math.asin(
            Math.sqrt(
              Math.pow(Math.sin(latDelta / 2), 2) +
                Math.cos(latFrom) *
                  Math.cos(latTo) *
                  Math.pow(Math.sin(lonDelta / 2), 2)
            )
          );
        const earthRadius = 3959;
        const distance = Math.round(angle * earthRadius * 100) / 100;

        return {
          date: moment(booking.bookingDate).format("DD-MM-YYYY (ddd)"),
          bookings: [
            {
              uniqueId: booking?.uniqueId,
              bookingId: booking?.bookingId,
              userId: booking?.userId,
              serviceId: booking?.serviceId,
              serviceName: booking?.serviceName,
              rate: booking?.rate,
              booking_amt: booking?.booking_amt,
              numOfDogs: booking?.numOfDogs,
              dogsid: booking?.dogsid,
              subTotal: booking?.subTotal,
              bookingDate: booking?.bookingDate,
              bookingDay: booking?.bookingDay,
              pickup: booking?.pickup,
              dropOff: booking?.dropOff,
              isFulfilled: booking?.isFulfilled,
              createdPaymentId: booking?.createdPaymentId,
              booking_discount: booking?.booking_discount,
              discount_type: booking?.discount_type,
              isDeleted: booking?.isDeleted,
              createdOn: booking?.createdOn,
              is_completed: booking?.is_completed,
              advanced_discount_id: booking?.advanced_discount_id,
              sort_order: booking?.sort_order,
              dogdetails: dogDetails,
              isReoccuring: 0,
              userdata: {
                id: booking?.id,
                name: booking?.name,
                email: booking?.email,
                mobileNumber: booking?.mobileNumber,
                whatsupNumber: booking?.whatsupNumber,
                thumbProfilePicture: booking?.thumbProfilePicture,
                profilePicture: booking?.profilePicture,
                identityNumber: booking?.identityNumber,
                identityImage: booking?.identityImage,
                isDeleted: booking?.isDeleted,
                api_token: booking?.api_token,
                created_at: booking?.created_at,
                updated_at: booking?.updated_at,
                userType: booking?.userType,
                isDogWalker: booking?.isDogWalker,
                latitude: booking?.latitude,
                longitude: booking?.longitude,
                address_line: booking?.address_line,
                address: booking?.address,
                address_line1: booking?.address_line1,
                address_line2: booking?.address_line2,
                house_number: booking?.house_number,
                street_name: booking?.street_name,
                posttown: booking?.posttown,
                country: booking?.country,
                postcode: booking?.postcode,
                walkerband: booking?.walkerband,
                ownerDiscount: booking?.ownerDiscount,
                discount_from: booking?.discount_from,
                discount_to: booking?.discount_to,
                gcmId: booking?.gcmId,
                gcmUpdatedAt: booking?.gcmUpdatedAt,
                fcm_token: booking?.fcm_token,
                fcm_token_updated_at: booking?.fcm_token_updated_at,
                appVersion: booking?.appVersion,
                deviceToken: booking?.deviceToken,
                tokenUpdatedAt: booking?.tokenUpdatedAt,
                badgeCount: booking?.badgeCount,
                web_player_id: booking?.web_player_id,
                client_status: booking?.client_status,
                walker_login_status: booking?.walker_login_status,
                hide_in_walkers_list: booking?.hide_in_walkers_list,
                distance1: distance,
              },
            },
          ],
        };
      })
    );

    // Process all booking details
    updatedData1 = await Promise.all(
      AllbookingDetails.map(async (booking) => {
        const dogDetails = await getDogDetails(booking.dogsid);
        const reoccuringDetails = await queryPromise(
          `SELECT isEveryWeek as isReoccuring FROM booking_master WHERE bookingId = ?;`,
          [booking.bookingId]
        );
        let latFrom = 0;
        let lonFrom = 0;

        if (latitude) {
          latFrom = parseFloat(latitude);
        }

        if (longitude) {
          lonFrom = parseFloat(longitude);
        }

        // Assuming userDetails.latitude and userDetails.longitude are available
        let latTo = parseFloat(booking?.latitude || 0);
        let lonTo = parseFloat(booking?.longitude || 0);

        const latDelta = latTo - latFrom;
        const lonDelta = lonTo - lonFrom;
        const angle =
          2 *
          Math.asin(
            Math.sqrt(
              Math.pow(Math.sin(latDelta / 2), 2) +
                Math.cos(latFrom) *
                  Math.cos(latTo) *
                  Math.pow(Math.sin(lonDelta / 2), 2)
            )
          );
        const earthRadius = 3959;
        const distance = Math.round(angle * earthRadius * 100) / 100;
        return {
          date: moment(booking.bookingDate).format("DD-MM-YYYY (ddd)"),
          bookings: [
            {
              uniqueId: booking?.uniqueId,
              bookingId: booking?.bookingId,
              userId: booking?.userId,
              serviceId: booking?.serviceId,
              serviceName: booking?.serviceName,
              rate: booking?.rate,
              booking_amt: booking?.booking_amt,
              numOfDogs: booking?.numOfDogs,
              dogsid: booking?.dogsid,
              subTotal: booking?.subTotal,
              bookingDate: booking?.bookingDate,
              bookingDay: booking?.bookingDay,
              pickup: booking?.pickup,
              dropOff: booking?.dropOff,
              isFulfilled: booking?.isFulfilled,
              createdPaymentId: booking?.createdPaymentId,
              booking_discount: booking?.booking_discount,
              discount_type: booking?.discount_type,
              isDeleted: booking?.isDeleted,
              createdOn: booking?.createdOn,
              is_completed: booking?.is_completed,
              advanced_discount_id: booking?.advanced_discount_id,
              sort_order: booking?.sort_order,
              dogdetails: dogDetails,
              isReoccuring: 0,
              userdata: {
                id: booking?.id,
                name: booking?.name,
                email: booking?.email,
                mobileNumber: booking?.mobileNumber,
                whatsupNumber: booking?.whatsupNumber,
                thumbProfilePicture: booking?.thumbProfilePicture,
                profilePicture: booking?.profilePicture,
                identityNumber: booking?.identityNumber,
                identityImage: booking?.identityImage,
                isDeleted: booking?.isDeleted,
                api_token: booking?.api_token,
                created_at: booking?.created_at,
                updated_at: booking?.updated_at,
                userType: booking?.userType,
                isDogWalker: booking?.isDogWalker,
                latitude: booking?.latitude,
                longitude: booking?.longitude,
                address_line: booking?.address_line,
                address: booking?.address,
                address_line1: booking?.address_line1,
                address_line2: booking?.address_line2,
                house_number: booking?.house_number,
                street_name: booking?.street_name,
                posttown: booking?.posttown,
                country: booking?.country,
                postcode: booking?.postcode,
                walkerband: booking?.walkerband,
                ownerDiscount: booking?.ownerDiscount,
                discount_from: booking?.discount_from,
                discount_to: booking?.discount_to,
                gcmId: booking?.gcmId,
                gcmUpdatedAt: booking?.gcmUpdatedAt,
                fcm_token: booking?.fcm_token,
                fcm_token_updated_at: booking?.fcm_token_updated_at,
                appVersion: booking?.appVersion,
                deviceToken: booking?.deviceToken,
                tokenUpdatedAt: booking?.tokenUpdatedAt,
                badgeCount: booking?.badgeCount,
                web_player_id: booking?.web_player_id,
                client_status: booking?.client_status,
                walker_login_status: booking?.walker_login_status,
                hide_in_walkers_list: booking?.hide_in_walkers_list,
                distance1: distance,
              },
            },
          ],
        };
      })
    );

    if (updatedData?.length > 0) {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: {
          data_14days: updatedData,
          data_all: updatedData1,
        },
      });
    } else {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: {
          data_14days: [],
          data_all: [],
        },
      });
    }
  } catch (error) {
    console.error("Error in processing request:", error);
    res.status(500).json({
      code: 500,
      code_status: 202,
      status: false,
      message: "Internal Server Error",
    });
  }
};



// walker_calendar_booking

const walker_calendar_booking = async (req, res) => {
  try {
    const { date, latitude, id, longitude } = req.body;

    // Fetch walker details
    const walkerDetailQuery = `
      SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, 
      identityNumber, identityImage, isDeleted, api_token, created_at, updated_at, userType, 
      isDogWalker, latitude, longitude, address_line, address, address_line1, address_line2, 
      house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, 
      discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, 
      appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, 
      walker_login_status, hide_in_walkers_list 
      FROM users WHERE id = ?`;

    const walkerDetail = await queryPromise(walkerDetailQuery, [id]);

    if (!walkerDetail[0]) {
      return res.status(200).json({
        code: 500,
        code_status: 204,
        status: false,
        message: "user not found",
      });
    }

    const walkerLoginStatus = walkerDetail[0].walker_login_status;

    if (walkerLoginStatus !== "enabled") {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "Account is temporarily disabled",
      });
    }

    // Fetch owners mapped to the walker
    const ownerMappingQuery =
      "SELECT DISTINCT ownerId FROM owner_walker_mapping WHERE walkerId = ?";
    const ownerMappingData = await queryPromise(ownerMappingQuery, [id]);

    if (!ownerMappingData.length) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "data not found",
      });
    }

    const ownerIds = ownerMappingData.map((item) => item.ownerId);

    // Fetch details of owners and their bookings in one go
    const ownerDetailsQuery = `
      SELECT users.*, booking_details.*, 
      DATE_FORMAT(booking_details.bookingDate, "%Y-%m-%d") as bookingDate,
      service_master.sort_order 
      FROM users 
      JOIN booking_details ON users.id = booking_details.userId 
      JOIN service_master ON service_master.serviceId = booking_details.serviceId 
      JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId 
      WHERE owner_walker_mapping.walkerId = ? 
      AND booking_details.bookingDate = ? 
      AND booking_details.isDeleted = 0 
      AND booking_details.isAccepted = 1 
      AND users.id IN (?)
      ORDER BY users.name ASC`;

    const ownerDetails = await queryPromise(ownerDetailsQuery, [
      id,
      date,
      ownerIds,
    ]);

    if (!ownerDetails.length) {
      return res.status(200).json({
        code: 500,
        code_status: 204,
        status: false,
        message: "user not found",
      });
    }

    // Create a Map to track unique booking IDs and previous_data
    const uniqueBookingIds = new Set();
    const previous_data = [];

    for (const booking of ownerDetails) {
      if (uniqueBookingIds.has(booking.uniqueId)) continue;
      uniqueBookingIds.add(booking.uniqueId);

      // Fetch dog details
      const dogIds = booking.dogsid.split(",");
      const dogDetailsQuery =
        "SELECT id, dogName, dogPic, breed, age FROM dogs WHERE id IN (?)";
      const dogDetails = await queryPromise(dogDetailsQuery, [dogIds]);

      // Fetch reoccurring details
      const reoccuringDetailsQuery =
        "SELECT isEveryWeek as isReoccuring FROM booking_master WHERE bookingId = ?";
      const reoccuringDetails = await queryPromise(reoccuringDetailsQuery, [
        booking.bookingId,
      ]);

      // Calculate distance
      const latFrom = parseFloat(latitude || 0);
      const lonFrom = parseFloat(longitude || 0);
      const latTo = parseFloat(booking.latitude || 0);
      const lonTo = parseFloat(booking.longitude || 0);

      const latDelta = latTo - latFrom;
      const lonDelta = lonTo - lonFrom;
      const angle =
        2 *
        Math.asin(
          Math.sqrt(
            Math.pow(Math.sin(latDelta / 2), 2) +
              Math.cos(latFrom) *
                Math.cos(latTo) *
                Math.pow(Math.sin(lonDelta / 2), 2)
          )
        );
      const earthRadius = 3959; // Earth radius in miles
      const distance = Math.round(angle * earthRadius * 100) / 100;

      previous_data.push({
        uniqueId: booking.uniqueId,
        bookingId: booking.bookingId,
        userId: booking.userId,
        serviceId: booking.serviceId,
        serviceName: booking.serviceName,
        rate: booking.rate,
        booking_amt: booking.booking_amt,
        numOfDogs: booking.numOfDogs,
        dogsid: booking.dogsid,
        subTotal: booking.subTotal,
        bookingDate: booking.bookingDate,
        bookingDay: booking.bookingDay,
        pickup: booking.pickup,
        dropOff: booking.dropOff,
        isFulfilled: booking.isFulfilled,
        createdPaymentId: booking.createdPaymentId,
        booking_discount: booking.booking_discount,
        discount_type: booking.discount_type,
        isDeleted: booking.isDeleted,
        createdOn: booking.createdOn,
        is_completed: booking.is_completed,
        advanced_discount_id: booking.advanced_discount_id,
        sort_order: booking.sort_order,
        dogdetails: dogDetails.map((dog) => ({
          id: dog.id,
          dogName: dog.dogName,
          dogPic: dog.dogPic,
          breed: dog.breed,
          age: dog.age,
        })),
        isReoccuring: reoccuringDetails[0]?.isReoccuring,
        userdata: {
          id: booking.id,
          name: booking.name,
          email: booking.email,
          mobileNumber: booking.mobileNumber,
          whatsupNumber: booking.whatsupNumber,
          thumbProfilePicture: booking.thumbProfilePicture,
          profilePicture: booking.profilePicture,
          identityNumber: booking.identityNumber,
          identityImage: booking.identityImage,
          isDeleted: booking.isDeleted,
          api_token: booking.api_token,
          created_at: booking.created_at,
          updated_at: booking.updated_at,
          userType: booking.userType,
          isDogWalker: booking.isDogWalker,
          latitude: booking.latitude,
          longitude: booking.longitude,
          address_line: booking.address_line,
          address: booking.address,
          address_line1: booking.address_line1,
          address_line2: booking.address_line2,
          house_number: booking.house_number,
          street_name: booking.street_name,
          posttown: booking.posttown,
          country: booking.country,
          postcode: booking.postcode,
          walkerband: booking.walkerband,
          ownerDiscount: booking.ownerDiscount,
          discount_from: booking.discount_from,
          discount_to: booking.discount_to,
          gcmId: booking.gcmId,
          gcmUpdatedAt: booking.gcmUpdatedAt,
          fcm_token: booking.fcm_token,
          fcm_token_updated_at: booking.fcm_token_updated_at,
          appVersion: booking.appVersion,
          deviceToken: booking.deviceToken,
          tokenUpdatedAt: booking.tokenUpdatedAt,
          badgeCount: booking.badgeCount,
          web_player_id: booking.web_player_id,
          client_status: booking.client_status,
          walker_login_status: booking.walker_login_status,
          hide_in_walkers_list: booking.hide_in_walkers_list,
          distance1: distance,
        },
      });
    }

    return res.status(200).json({
      code: 200,
      status: true,
      code_status: 200,
      data: {
        previous_data: previous_data,
      },
    });
  } catch (error) {
    console.error("Error in processing request:", error);
    res.status(500).json({
      code: 500,
      code_status: 202,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// re_occuring_order
const re_occuring_order = async (req, res) => {
  try {
    const { day } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query1 = `select id  from users where api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    const query = `SELECT booking_details.bookingDay, booking_details.bookingId, booking_details.serviceId,
    booking_details.serviceName, booking_details.numOfDogs
FROM booking_details
LEFT JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
inner join booking_master on booking_master.bookingId = booking_details.bookingId
WHERE owner_walker_mapping.ownerId = ? AND booking_details.isDeleted = 0 
 AND booking_details.bookingDay = ? AND booking_master.isEveryWeek = 1
GROUP BY booking_details.serviceName, booking_details.bookingDay`;
    const val = [queryRes1[0]?.id, day];
    const queryRes = await queryPromise(query, val);

    if (queryRes.length > 0) {
      const uniqueRows = [...new Set(queryRes?.map(JSON.stringify))].map(
        JSON.parse
      );
      res.json({
        code: 200,
        code_status: 200,
        status: true,
        data: { previous_data: uniqueRows },
      });
    } else {
      res.json({
        code: 500,
        code_status: 203,
        status: false,
        message: "Data not found",
      });
    }
  } catch (error) {
    console.error(error);
    res.json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// re_occuring_order_data
const re_occuring_order_data = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query1 = `select id  from users where api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    const query = `SELECT booking_details.bookingDay, booking_details.bookingId, booking_details.serviceId,
    booking_details.serviceName, booking_details.numOfDogs
FROM booking_details
LEFT JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
inner join booking_master on booking_master.bookingId = booking_details.bookingId
WHERE owner_walker_mapping.ownerId = ? AND booking_details.isDeleted = 0 AND booking_details.bookingDate >= CURDATE() 
 AND booking_master.isEveryWeek = 1
GROUP BY booking_details.bookingDay`;
    const val = [queryRes1[0].id];
    const queryRes = await queryPromise(query, val);

    if (queryRes.length > 0) {
      const uniqueRows = [...new Set(queryRes?.map(JSON.stringify))].map(
        JSON.parse
      );
      res.json({
        code: 200,
        code_status: 200,
        status: true,
        data: { previous_data: uniqueRows },
      });
    } else {
      res.json({
        code: 500,
        code_status: 203,
        status: false,
        message: "Data not found",
      });
    }
  } catch (error) {
    console.error(error);
    res.json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// check reoccuring orders
const check_owner_reoccurring_orders = async (req, res) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query1 = `SELECT id, userType FROM users WHERE api_token = ?`;
    const val1 = [token];
    const queryRes1 = await queryPromise(query1, val1);

    const date1 = new Date().toISOString().slice(0, 10);

    const ownerId = queryRes1[0]?.id;

    const userType = queryRes1[0]?.userType;

    if (userType === "dog-owner") {
      const query2 = `SELECT owner_walker_mapping.bookingId
      FROM owner_walker_mapping
      LEFT JOIN booking_master ON booking_master.bookingId = owner_walker_mapping.bookingId
      WHERE owner_walker_mapping.ownerId = ? AND booking_master.isEveryWeek = 1`;
      const val2 = [ownerId];
      const walkerdata = await queryPromise(query2, val2);

      if (walkerdata.length > 0) {
        const booking_ids = walkerdata?.map((d) => d.bookingId);

        const query3 = `SELECT booking_details.bookingDay, booking_details.bookingId, booking_details.serviceId,
        booking_details.serviceName, booking_details.numOfDogs
 FROM booking_details
 LEFT JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
 WHERE booking_details.bookingId IN (?) AND booking_details.isDeleted = 0
 GROUP BY booking_details.serviceName, booking_details.bookingDay`;
        const val3 = [booking_ids];
        const bookingdetails = await queryPromise(query3, val3);

        if (bookingdetails?.length > 0) {
          return res.json({
            code: 200,
            code_status: 200,
            status: true,
            orders: 1,
          });
        }
      }
      return res.json({ code: 200, code_status: 200, status: true, orders: 0 });
    } else {
      return res.json({
        code: 500,
        code_status: 203,
        status: false,
        message: "This is a Dog Walker",
      });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// notifications
const notifications = async (req, res) => {
  try {
    const userId = req.body.userid;

    const query1 = `
    SELECT 
      notificationapi.id, 
      notificationapi.userid, 
      notificationapi.walkerid, 
      notificationapi.ownerid, 
      notificationapi.bookingid, 
      notificationapi.admin_notificationID, 
      notificationapi.type, 
      notificationapi.title, 
      notificationapi.content, 
      notificationapi.is_deleted,
      DATE_FORMAT(notificationapi.created_at, '%Y-%m-%d %H:%i:%s') as created_at,
      DATE_FORMAT(notificationapi.updated_at, '%Y-%m-%d %H:%i:%s') as updated_at,
      booking_master.bookingId, 
      booking_master.dgBookingId, 
      booking_master.userId, 
      booking_master.bookingType, 
      booking_master.isEveryWeek, 
      DATE_FORMAT(booking_master.bookingStartDate, '%Y-%m-%d') as bookingStartDate,
      DATE_FORMAT(booking_master.bookingEndDate, '%Y-%m-%d') as bookingEndDate,
      booking_master.status, 
      booking_master.bookingValue,
      booking_master.remarks, 
      booking_master.booking_discount, 
      booking_master.discount_type, 
      booking_master.isOrderComplete, 
      booking_master.isCancelled, 
      booking_master.createdOn, 
      booking_master.updatedOn, 
      booking_master.manual_flag,
      owner.name as ownername ,
      walker.name as walkername,
      booking_details.serviceName as servicenames
    FROM notificationapi
    LEFT JOIN booking_master ON booking_master.bookingId = notificationapi.bookingid
    JOIN users AS owner ON owner.id = notificationapi.ownerid
    JOIN users AS walker ON walker.id = notificationapi.userid
    JOIN booking_details ON booking_details.bookingId = notificationapi.bookingid
    WHERE 
      notificationapi.userid = ?
      AND notificationapi.is_deleted = 0
      AND booking_master.isCancelled = 0
    GROUP BY notificationapi.id
    ORDER BY notificationapi.id DESC`;

    const val1 = [userId];
    const invite_data = await queryPromise(query1, val1);

    if (invite_data?.length === 0) {
      // No data found
      return res.status(200).json({
        code: 500,
        status: true,
        code_status: 204,
        message: "Data not found",
      });
    }

    const currentDate = new Date()?.toISOString()?.split("T")[0];
    const response = {
      code: 200,
      status: true,
      code_status: 200,
      data: invite_data?.map((data) => allNotifications(data, currentDate)),
    };

    res.status(200).json(response);
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};
const allNotifications = (data, currentDate) => {
  return {
    id: data?.id,
    userid: data?.userid,
    walkerid: data?.walkerid,
    ownerid: data?.ownerid,
    bookingid: data?.bookingid,
    admin_notificationID: data?.admin_notificationID,
    type: data?.type,
    title: data?.title,
    content: data?.content,
    is_deleted: data?.is_deleted,
    created_at: data?.created_at,
    updated_at: data?.updated_at,
    bookingId: data?.bookingId,
    dgBookingId: data?.dgBookingId,
    userId: data?.userId,
    bookingType: data?.bookingType,
    isEveryWeek: data?.isEveryWeek,
    bookingStartDate: data?.bookingStartDate,
    bookingEndDate: data?.bookingEndDate,
    status: data?.status,
    bookingValue: data?.bookingValue,
    remarks: data?.remarks,
    booking_discount: data?.booking_discount,
    discount_type: data?.discount_type,
    isOrderComplete: data?.isOrderComplete,
    isCancelled: data?.isCancelled,
    createdOn: data?.createdOn,
    updatedOn: data?.updatedOn,
    manual_flag: data?.manual_flag,
    notification_type: "booking",
    ownername: data?.ownername,
    walkername: data?.walkername,
    created: currentDate,
    servicenames: data?.servicenames,
    ownername1: { name: data?.ownername },
    walkername1: { name: data?.walkername },
  };
};

// edit_walker_booking
const edit_walker_booking = async (req, res) => {
  try {
    const {
      rate,
      walkerId,
      bookingDate,
      subTotal,
      serviceId,
      serviceName,
      ownerId,
      bookingId,
    } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query4 = `SELECT * FROM booking_details WHERE bookingId = ?`;
    const val4 = [bookingId];
    const queryRes4 = await queryPromise(query4, val4);

    if (queryRes4.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking not exist",
      });
    }
    const day = queryRes4[0].bookingDay;
    const oldService = queryRes4[0].serviceName;

    // const query1 = `SELECT booking_details.serviceId, booking_details.serviceName FROM booking_details
    // inner join owner_walker_mapping on owner_walker_mapping.bookingId = booking_details.bookingId
    //  WHERE booking_details.bookingDate = ? and booking_details.serviceId = ? and booking_details.serviceName = ?
    // and owner_walker_mapping.walkerId = ?`;
    // const val1 = [bookingDate, serviceId, serviceName, walkerId];
    // const queryRes1 = await queryPromise(query1, val1);

    // if (queryRes1.length > 0) {
    //   return res.status(200).json({
    //     code: 500,
    //     code_status: 203,
    //     status: false,
    //     data: "Walker already has a booking for this Service on the same date",
    //   });
    // }
    const query = `update booking_details set serviceId = ?,serviceName = ?,rate = ?,subTotal = ?  WHERE bookingId = ? AND bookingDate = ? AND userId = ?`;
    const val = [
      serviceId,
      serviceName,
      rate,
      subTotal,
      bookingId,
      bookingDate,
      ownerId,
    ];
    const queryRes = await queryPromise(query, val);

    const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0;`;
    const total = bookingId;
    const sumSubtotal = await queryPromise(sumSubTotal, total);
    // console.log(sumSubtotal[0].sum)
    const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
    const BookingValue = [sumSubtotal[0].sum, bookingId];
    const updatedValue = await queryPromise(BookingUpdate, BookingValue);

    if (queryRes) {
      const walkerCheckQuery = `select name,deviceToken,userType from users where id = ?`;
      const walkerValues = [walkerId];
      const ownerCheckQuery = `select name,deviceToken,userType from users where id = ?`;
      const ownerValues = [ownerId];

      const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

      const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
      const ownerName = ownerRes[0].name;

      const regOwnerId = [ownerRes[0]?.deviceToken];
      const ownerPayload = {
        notification: {
          title: "Booking Modified",
          body: `Your ${oldService} booking on ${day} has been changed to ${serviceName} service? Please contact the walker if there any problems with this.`,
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
          title: "Booking Modified",
          body: `You have successfully edited your booking with ${ownerName} for ${day}, ${bookingDate}.`,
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

      return res.status(200).json({
        code: 200,
        code_status: 200,
        status: true,
        message: "Booking Modified Successfully",
      });
    } else {
      return res.json({
        code: 500,
        code_status: 203,
        status: false,
        data: "No changes have been made",
      });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// cancel_walker_booking_multi_bookings
const cancel_walker_booking_multi_bookings = async (req, res) => {
  try {
    const { walkerId, bookingsToProcess } = req.body;
    // const tokenHeader = req.headers.authorization;
    // const prefix = "Bearer";
    // const token = tokenHeader?.split(" ")[1];

    // const resToken = await tokenChecker(tokenHeader);
    // if (!resToken) {
    //   return res.status(200).json({
    //     code: 500,
    //     code_status: 202,
    //     status: false,
    //     message: "User is not valid",
    //   });
    // }

    const successResponses = [];
    let totalDeletedBookings = 0;
    const errorResponses = [];

    for (const booking of bookingsToProcess) {
      const { bookingDate, bookingId, uniqueId } = booking;

      const query4 = `SELECT * FROM booking_details WHERE bookingId = ? AND bookingDate = ? and uniqueId = ?`;
      const val4 = [bookingId, bookingDate, uniqueId];
      const queryRes4 = await queryPromise(query4, val4);

      if (queryRes4.length === 0) {
        errorResponses.push({
          bookingId,
          bookingDate,
          uniqueId,
          error: "Invalid bookings data",
        });
        continue;
      }

      const day = queryRes4[0].bookingDay;
      const oldService = queryRes4[0].serviceName;

      const query2 = `SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?`;
      const val2 = [walkerId, bookingId];
      const queryRes2 = await queryPromise(query2, val2);
      const ownerId = queryRes2[0].ownerId;

      const query = `UPDATE booking_details SET isDeleted = 1 WHERE userId = ? AND bookingId = ? AND bookingDate = ? and uniqueId = ?`;
      const val = [ownerId, bookingId, bookingDate, uniqueId];
      const queryRes = await queryPromise(query, val);

      if (queryRes) {
        const walkerCheckQuery = `select name as new,deviceToken,userType from users where id = ?`;
        const walkerValues = [walkerId];
        const ownerCheckQuery = `select name,deviceToken,userType from users where id = ?`;
        const ownerValues = [ownerId];

        const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);
        const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
        const ownerName = ownerRes[0].name;
        const walkerName = walkerRes[0].new;

        const regOwnerId = [ownerRes[0]?.deviceToken];
        const ownerPayload = {
          notification: {
            title: "Booking Cancelled",
            body: `Your booking has been Cancelled by ${walkerName} for ${day}, ${bookingDate}.`,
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
            body: `You have Cancelled the booking of ${ownerName} for ${day}, ${bookingDate}.`,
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

        totalDeletedBookings += queryRes.changedRows;

        successResponses.push({
          code: 200,
          code_status: 200,
          status: true,
          data: `${totalDeletedBookings} Booking(s) deleted successfully!`,
        });
      } else {
        errorResponses.push({
          error: "Failed to delete booking",
        });
      }
    }

    return res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      data: `${totalDeletedBookings} Booking(s) deleted successfully!`,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// resign_admin_walker_multi_bookings
const resign_admin_walker_multi_bookings = async (req, res, next) => {
  try {
    const { walkerId, bookingsToProcess } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    let totalReassignedBookings = 0;

    const date = new Date().toISOString().slice(0, 19).replace("T", " ");

    for (const bookingInfo of bookingsToProcess) {
      const { bookingDate, bookingId, uniqueId } = bookingInfo;

      const [walkerExist] = await queryPromise(
        "SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?",
        [walkerId, bookingId]
      );
      console.log(walkerId, bookingId);

      if (walkerExist) {
        const ownerId = walkerExist.ownerId;
        const [bookingExist] = await queryPromise(
          "SELECT * FROM booking_details WHERE uniqueId = ?",
          [uniqueId]
        );

        if (bookingExist) {
          if (bookingExist.isDeleted === 1) {
            res.status(200).json({
              code: 500,
              code_status: 203,
              status: false,
              data: "Booking already reassigned to admin",
            });
            return;
          }

          const time = Math.floor(Date.now() / 1000);
          const dgBookingId = "dg" + time;

          const booking = await queryPromise(
            "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
              dgBookingId,
              ownerId,
              "normal",
              0,
              bookingExist.subTotal,
              1,
              bookingDate,
              bookingDate,
              time,
            ]
          );
          totalReassignedBookings += booking.affectedRows;
          if (booking.affectedRows > 0) {
            const accountExists = await queryPromise(
              'SELECT * FROM userAccount WHERE ownerid = ? AND mandateid != ""',
              [ownerId]
            );

            if (accountExists.length > 0) {
              const mandateid = accountExists[0].mandateid;

              const insertData = {
                userId: bookingExist.userId,
                bookingId: booking.insertId,
                serviceId: bookingExist.serviceId,
                serviceName: bookingExist.serviceName,
                rate: bookingExist.rate,
                numOfDogs: bookingExist.numOfDogs,
                dogsid: bookingExist.dogsid,
                subTotal: bookingExist.subTotal,
                bookingDate: bookingExist.bookingDate,
                bookingDay: bookingExist.bookingDay,
                pickup: bookingExist.pickup,
                dropOff: bookingExist.dropOff,
                isFulfilled: bookingExist.isFulfilled,
                isDeleted: bookingExist.isDeleted,
                createdOn: bookingExist.createdOn,
                is_completed: bookingExist.is_completed,
              };

              const insertBooking = await queryPromise(
                "INSERT INTO booking_details SET ?",
                insertData
              );

              const acceptBooking = await queryPromise(
                "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                [ownerId, walkerId, booking.insertId, 0, date, 1, date]
              );

              const query1 = `UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND userId = ? AND bookingStartDate = ?`;
              const value1 = [
                booking.insertId,
                bookingId,
                ownerId,
                bookingDate,
              ];
              await queryPromise(query1, value1);

              const updateBooking = await queryPromise(
                "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
                [uniqueId]
              );

              const currentTimestamp = new Date();
              const formattedCurrentTimestamp = currentTimestamp
                .toISOString()
                .slice(0, 19)
                .replace("T", " ");
              const unixTimestamp = Math.floor(currentTimestamp / 1000);

              const walkerNameQuery = `SELECT name FROM users WHERE id = ?`;
              const [walkerName] = await queryPromise(walkerNameQuery, [
                walkerId,
              ]);

              const Newmessage = `${walkerName?.name} has assigned this booking to Admin.`;

              const adminNotificationQuery = `
                INSERT INTO admin_notification (bookingid, walkerId, ownerid, assigned, title, message, createdOn, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              `;

              const adminNotificationValues = [
                booking.insertId,
                walkerId,
                ownerId,
                0,
                "Booking Assigned",
                Newmessage,
                unixTimestamp,
                formattedCurrentTimestamp,
              ];

              await queryPromise(
                adminNotificationQuery,
                adminNotificationValues
              );

              const walkerCheckQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
              const ownerCheckQuery = `SELECT id, deviceToken, userType FROM users WHERE id = ?`;

              const walkerValues = [walkerId];
              const ownerValues = [ownerId];

              const [walkerRes] = await queryPromise(
                walkerCheckQuery,
                walkerValues
              );
              const [ownerRes] = await queryPromise(
                ownerCheckQuery,
                ownerValues
              );

              if (ownerRes && walkerRes) {
                const regWalkerId = [walkerRes.deviceToken];

                const walkerPayload = {
                  notification: {
                    title: "Booking has been assigned to Admin",
                    body: `You have successfully re-assigned the booking to the admin.`,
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
                  booking.insertId,
                  "walker"
                );
              } else {
                res.status(200).json({
                  code: 500,
                  code_status: 203,
                  status: false,
                  data: "No data found",
                });
                return; // Return to exit the function if no data is found.
              }
            } else {
              res.status(200).json({
                code: 500,
                code_status: 203,
                status: false,
                data: "No account found for owner",
              });
              return; // Return to exit the function if no account is found for the owner.
            }
          } else {
            res.status(200).json({
              code: 500,
              code_status: 203,
              status: false,
              data: "Error creating booking in booking_master table",
            });
            return; // Return to exit the function if an error occurs while creating a booking.
          }
        } else {
          res.status(200).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "No booking found for the provided uniqueId",
          });
          return; // Return to exit the function if no booking is found for the provided uniqueId.
        }
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "No matching record found in owner_walker_mapping table",
        });
        return; // Return to exit the function if no matching record is found in owner_walker_mapping table.
      }
    }

    // Send a single response outside the loop after processing all bookings.
    res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      data: `${totalReassignedBookings} Booking(s) reassigned to admin successfully!`,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// cancel
const cancelOwner = async (req, res) => {
  try {
    const { bookingId, bookingDate, uniqueId } = req.body; // Remove ownerId from here
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const successResponses = [];
    let totalDeletedBookings = 0;
    const errorResponses = [];

    const query4 = `SELECT * FROM booking_details WHERE bookingId = ? AND bookingDate = ? and uniqueId = ?`;
    const val4 = [bookingId, bookingDate, uniqueId];
    const queryRes4 = await queryPromise(query4, val4);

    if (queryRes4.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking already Deleted",
      });
    }

    const day = queryRes4[0].bookingDay;

    const query2 = `SELECT * FROM owner_walker_mapping WHERE bookingId = ?`; // Change walkerId to bookingId
    const val2 = [bookingId];
    const queryRes2 = await queryPromise(query2, val2);

    const query = `UPDATE booking_details SET isDeleted = 1 WHERE bookingId = ? AND bookingDate = ? and uniqueId = ?`;
    const val = [bookingId, bookingDate, uniqueId];
    const queryRes = await queryPromise(query, val);

    if (queryRes.changedRows > 0) {
      // Extracted owner and walker IDs from the query results
      const ownerId = queryRes2[0].ownerId;
      const walkerId = queryRes2[0].walkerId;

      const walkerCheckQuery = `SELECT name as new, deviceToken, userType FROM users WHERE id = ?`;
      const walkerValues = [walkerId];
      const ownerCheckQuery = `SELECT name, deviceToken, userType FROM users WHERE id = ?`;
      const ownerValues = [ownerId];

      const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);
      const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);
      const ownerName = ownerRes[0].name;
      const walkerName = walkerRes[0].new;

      const regOwnerId = [ownerRes[0]?.deviceToken];

      const ownerPayload = {
        notification: {
          title: "Booking Cancelled",
          body: `Your booking has been Cancelled by ${walkerName} for ${day}, ${bookingDate}.`,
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
          body: `You have Cancelled the booking of ${ownerName} for ${day}, ${bookingDate}.`,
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

      totalDeletedBookings += queryRes.changedRows;

      successResponses.push({
        code: 200,
        code_status: 200,
        status: true,
        data: `Booking Deleted Successfully`,
      });
    } else {
      errorResponses.push({
        code: 500,
        code_status: 203,
        status: false,
        data: `No changes have been made`,
      });

      return res.status(500).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "No changes have been made",
      });
    }

    return res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      data: `Booking Deleted Successfully`,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

const today_booking = async (req, res) => {
  try {
    const { date, latitude, id, longitude } = req.body;

    // Validating Walker is Login-Active
    const walkerDetail = await queryPromise(
      `SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, identityImage, 
      isDeleted, api_token, created_at, updated_at, userType, isDogWalker, latitude, longitude, address_line, address, 
      address_line1, address_line2, house_number, street_name, posttown, country, postcode, walkerband, ownerDiscount, 
      discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, appVersion, deviceToken, 
      tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, hide_in_walkers_list 
      FROM users WHERE id = ?`,
      [id]
    );

    if (!walkerDetail[0]) {
      return res.status(200).json({
        code: 500,
        status: true,
        code_status: 204,
        message: "No data found",
      });
    }

    const walkerLoginStatus = walkerDetail[0]?.walker_login_status;

    if (walkerLoginStatus !== "enabled") {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "Account is temporarily disabled",
      });
    }

    // Fetching client data
    const data = await queryPromise(
      "SELECT DISTINCT ownerId FROM owner_walker_mapping WHERE walkerId = ?",
      [id]
    );
    // console.log(data);

    if (data?.length === 0) {
      return res.status(200).json({
        code: 500,
        status: true,
        code_status: 204,
        message: "No data found",
      });
    }

    const usersDetails = data?.map((item) => item?.ownerId);

    // Fetch all user details and booking details in parallel
    const [userData, allBookingDetails] = await Promise.all([
      queryPromise(
        `SELECT id, name, email, mobileNumber, whatsupNumber, thumbProfilePicture, profilePicture, identityNumber, 
        identityImage, isDeleted, api_token, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') as created_at, 
        DATE_FORMAT(updated_at, '%Y-%m-%d %H:%i:%s') as updated_at, userType, isDogWalker, latitude, longitude, 
        address_line, address, address_line1, address_line2, house_number, street_name, posttown, country, postcode, 
        walkerband, ownerDiscount, discount_from, discount_to, gcmId, gcmUpdatedAt, fcm_token, fcm_token_updated_at, 
        appVersion, deviceToken, tokenUpdatedAt, badgeCount, web_player_id, client_status, walker_login_status, 
        hide_in_walkers_list FROM users WHERE id IN (?) ORDER BY name ASC`,
        [usersDetails]
      ),
      queryPromise(
        `SELECT bd.uniqueId, bd.bookingId, bd.userId, bd.serviceId, bd.serviceName, bd.rate, bd.booking_amt, 
        bd.numOfDogs, bd.dogsid, bd.subTotal, DATE_FORMAT(bd.bookingDate, '%Y-%m-%d') as bookingDate, bd.bookingDay, 
        bd.pickup, bd.dropOff, bd.isFulfilled, bd.createdPaymentId, bd.booking_discount, bd.discount_type, bd.isDeleted, 
        bd.createdOn, bd.is_completed, bd.advanced_discount_id, sm.sort_order 
        FROM booking_details bd
        INNER JOIN service_master sm ON sm.serviceId = bd.serviceId
        INNER JOIN booking_master bm ON bm.bookingId = bd.bookingId
        INNER JOIN owner_walker_mapping owm 
    ON owm.bookingId = bd.bookingId
        WHERE bd.userId IN (?) 
          AND DATE(bd.bookingDate) = CURDATE() 
          AND bd.isDeleted = 0 
          AND bd.isAccepted = 1 
          AND bm.isCancelled = 0
          AND owm.walkerId = ${id};`,
        [usersDetails]
      ),
    ]);
    // console.log(">>>>>>>",allBookingDetails)
    if (allBookingDetails?.length === 0) {
      return res.status(200).json({
        code: 500,
        status: true,
        code_status: 204,
        message: "No data found",
      });
    }

    // Extract unique dog IDs from booking details
    const allDogIds = Array.from(
      new Set(allBookingDetails.flatMap((booking) => booking.dogsid.split(",")))
    );

    // Fetch dog details based on extracted dog IDs
    const allDogDetails = await queryPromise(
      "SELECT id, dogName, dogPic, breed, age FROM dogs WHERE id IN (?)",
      [allDogIds]
    );

    const dogDetailsMap = allDogDetails.reduce((map, dog) => {
      map[dog.id] = dog;
      return map;
    }, {});

    const bookingDetailsMap = allBookingDetails.reduce((map, booking) => {
      if (!map[booking.userId]) {
        map[booking.userId] = [];
      }
      map[booking.userId].push(booking);
      return map;
    }, {});

    const reoccuringDetails = await queryPromise(
      `SELECT bookingId, isEveryWeek as isReoccuring FROM booking_master WHERE bookingId IN (?)`,
      [allBookingDetails.map((booking) => booking.bookingId)]
    );

    const reoccuringMap = reoccuringDetails.reduce((map, reoccuring) => {
      map[reoccuring.bookingId] = reoccuring.isReoccuring;
      return map;
    }, {});

    const updatedData = userData
      .map((userDetails) => {
        const bookingDetails = bookingDetailsMap[userDetails.id] || [];

        return bookingDetails.map((booking) => {
          const latFrom = parseFloat(latitude || 0);
          const lonFrom = parseFloat(longitude || 0);
          const latTo = parseFloat(userDetails?.latitude || 0);
          const lonTo = parseFloat(userDetails?.longitude || 0);

          const latDelta = latTo - latFrom;
          const lonDelta = lonTo - lonFrom;
          const angle =
            2 *
            Math.asin(
              Math.sqrt(
                Math.pow(Math.sin(latDelta / 2), 2) +
                  Math.cos(latFrom) *
                    Math.cos(latTo) *
                    Math.pow(Math.sin(lonDelta / 2), 2)
              )
            );
          const earthRadius = 3959;
          const distance = Math.round(angle * earthRadius * 100) / 100;

          const formattedDate = moment(booking.bookingDate).format(
            "DD-MM-YYYY (ddd)"
          );

          return {
            ...booking,
            dogdetails: booking.dogsid
              .split(",")
              .map((dogId) => dogDetailsMap[parseInt(dogId)] || {}),
            isReoccuring: reoccuringMap[booking.bookingId],
            userdata: {
              ...userDetails,
              distance1: distance,
            },
          };
        });
      })
      .flat();

    if (updatedData?.length > 0) {
      return res.status(200).json({
        code: 200,
        status: true,
        code_status: 200,
        data: {
          previous_data: updatedData,
        },
      });
    } else {
      return res.status(200).json({
        code: 500,
        status: true,
        code_status: 204,
        message: "No data found",
      });
    }
  } catch (error) {
    console.error("Error in processing request:", error);
    res.status(500).json({
      code: 500,
      code_status: 202,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// work completed

const work_completed = async (req, res) => {
  try {
    const { bookingId, uniqueId, ownerId, walkerId, date } = req.body;
    const query = `
      SELECT * FROM booking_details 
      INNER JOIN booking_master ON booking_master.bookingId = booking_details.bookingId
      WHERE uniqueId = ? AND booking_details.bookingId = ?
      AND booking_details.isDeleted = 0 
      AND booking_master.isCancelled = 0`;
    const val = [uniqueId, bookingId];
    const bookingDetails = await queryPromise(query, val);
    const completed = bookingDetails[0].is_completed;
    const subTotal = bookingDetails[0].subTotal;
    const dates = new Date(bookingDetails[0].bookingDate);

    const service = bookingDetails[0].serviceName;
    const day = bookingDetails[0].bookingDay;
    // Get tomorrow's date
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (dates >= tomorrow) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "You can't complete future walkings",
      });
    }

    if (completed === 1) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking is already completed",
      });
    } else {
      const query1 = `
        UPDATE booking_details SET is_completed = 1 WHERE uniqueId = ? AND bookingId = ?
      `;
      const val1 = [uniqueId, bookingId];
      const bookingDetails1 = await queryPromise(query1, val1);

      const query11 = `
      UPDATE booking_details SET booking_amt = ? WHERE uniqueId = ? AND bookingId = ?
    `;
      const val11 = [subTotal, uniqueId, bookingId];
      const bookingDetails11 = await queryPromise(query11, val11);

      // dog_details
      const dogIds = bookingDetails[0].dogsid.split(",").map((id) => id.trim());
      let dogsNames = [];

      for (const dogId of dogIds) {
        const query3 = `
          SELECT dogName FROM dogs WHERE id = ?
        `;
        const val3 = [dogId];

        const dogDetails = await queryPromise(query3, val3);

        if (dogDetails.length > 0) {
          const dogsname = dogDetails[0].dogName;
          dogsNames.push(dogsname);
        }
      }

      if (bookingDetails1.affectedRows > 0) {
        const walkerCheckQuery = `SELECT name as walker, deviceToken, userType FROM users WHERE id = ?`;
        const walkerValues = [walkerId];
        const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

        const ownerCheckQuery = `SELECT name as owner, deviceToken, userType FROM users WHERE id = ?`;
        const ownerValues = [ownerId];
        const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);

        // Send notifications
        const regOwnerId = [ownerRes[0]?.deviceToken];

        const ownerPayload = {
          notification: {
            title: "Booking Completed",
            body: `${
              walkerRes[0].walker
            } has just completed your ${service} service with ${dogsNames.join(
              ", "
            )} today`,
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
            body: `Your booking for ${
              ownerRes[0].owner
            } for ${service} service on ${day}, ${dates.toLocaleDateString(
              "en-US",
              { month: "short", day: "numeric", year: "numeric" }
            )}. successfully Completed`,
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

        return res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: "Notification sent successfully.",
          update: 1,
        });
      } else {
        return res.status(500).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "Failed to update booking",
        });
      }
    }
  } catch (error) {
    console.error("Error in processing request:", error);
    res.status(500).json({
      code: 500,
      code_status: 202,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// remove holiday
const holidays_remove_holiday = async (req, res) => {
  try {
    const { id, date } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query = `UPDATE walkers_holidays SET isDeleted = 1 WHERE walker_id = ? AND holiday_date = ? AND isDeleted = 0`;
    const val = [id, date];
    const removeHoliday = await queryPromise(query, val);

    if (removeHoliday.affectedRows > 0) {
      return res.status(200).json({
        code: 200,
        code_status: 200,
        status: true,
        data: `${removeHoliday.affectedRows} Holiday${
          removeHoliday.affectedRows > 1 ? "s" : ""
        } removed successfully`,
      });
    } else {
      return res.status(200).json({
        code: 200,
        code_status: 200,
        status: true,
        data: "No holiday found to remove",
      });
    }
  } catch (error) {
    console.error("Error removing holiday:", error);
    return res.status(500).json({
      code: 500,
      code_status: 500,
      status: false,
      message: "Internal Server Error",
    });
  }
};

// upcoming normal
const upcomingNormal = async (req, res, next) => {
  try {
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(req.headers.authorization);
    if (!resToken) {
      return res.status(401).json({
        code: 200,
        status: true,
        code_status: 200,
        data: { upcoming_data: "" },
      });
    }
    const date = moment().format("YYYY-MM-DD");
    const query = `select booking_details.bookingDate,booking_details.serviceName, booking_details.serviceId,booking_master.bookingType
    from booking_details inner join booking_master on booking_master.bookingId = booking_details.bookingId
    inner join users on users.id = booking_details.userId where booking_details.isDeleted = 0  and booking_master.isCancelled = 0 and booking_details.bookingDate >= '${date}'
    and booking_master.bookingType = 'normal'
    and users.api_token = '${token}' order by booking_details.bookingDate asc`;

    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        res.status(500).json({
          code: 500,
          status: false,
          code_status: 500,
          message: "Error fetching users",
        });
      } else {
        if (results.length === 0) {
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: { upcoming_data: "" },
          });
        } else {
          const info = results;

          const result = {};

          info.forEach((item) => {
            const date = moment(item.bookingDate).format("YYYY-MM-DD");
            const serviceName = item.serviceName;
            const isCompleted = item.is_completed;
            const serviceId = item.serviceId;

            if (!result[date]) {
              result[date] = {};
            }

            if (!result[date][serviceName]) {
              result[date][serviceName] = 0;
            }

            result[date][serviceName] = serviceId;
            result[date]["is_completed"] = isCompleted;
          });
          // console.log(results.length);
          const finalResult = {
            upcoming_data: result,
          };
          res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            data: finalResult,
          });
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      code: 500,
      status: false,
      code_status: 500,
      message: "Error fetching users",
    });
  }
};

// notification_summary
const notification_summary = async (req, res, next) => {
  try {
    const { notificationId } = req.body;
    const query = `SELECT * FROM notificationapi WHERE id = ?`;
    const value = [notificationId];
    const notification = await queryPromise(query, value);
    const id = notification[0].admin_notificationID;
    if (notification.length > 0) {
      const query1 = `SELECT title, message, image FROM notification_master WHERE uniqueId = ?`;
      const value1 = [id];
      const notification1 = await queryPromise(query1, value1);

      if (notification1.length > 0) {
        const data = notification1[0];
        res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          data: { Notification_data: data },
        });
      } else {
        res.status(500).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "Wrong Data Pass",
        });
      }
    } else {
      res.status(500).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Wrong Data Pass",
      });
    }
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// transaction_new
const my_transaction_new = async (req, res, next) => {
  try {
    const userId = req.body.id;
    const query = `
      SELECT bm.*, bp.*
      FROM booking_master bm
      JOIN booking_payments bp ON bm.bookingId = bp.bookingId
      WHERE bm.userId = ? AND bp.transactionId != ''`;

    connection.query(query, [userId], (error, results) => {
      const data = {};
      const transaction = [];

      results.forEach((row) => {
        const date = new Date(row.createdOn * 1000); // Convert Unix timestamp to milliseconds
        const month = date.toLocaleString("en-US", { month: "long" });
        const year = date.getFullYear();

        const key = `${month},${year}`;

        if (data[key]) {
          data[key].amount += parseFloat(row.amount);
        } else {
          data[key] = {
            amount: parseFloat(row.amount),
            month: `${month},${year}`,
          };
        }
      });

      Object.values(data).forEach((item) => {
        transaction.push(item);
      });

      if (transaction.length > 0) {
        res.json({
          code: 200,
          status: true,
          code_status: 200,
          data: { data: transaction },
        });
      } else {
        res.status(200).json({
          code: 500,
          status: false,
          code_status: 204,
          message: "Data not found",
        });
      }
    });
  } catch (error) {
    res.status(500).json({ message: error?.message });
  }
};

// previous_earning

// async function walker_commission(commissionId, subTotal, service) {
//   try {
//     // console.log("subTotal",commissionId)

//     const query = `SELECT * FROM perference WHERE id = ?`;
//     const value = [commissionId];
//     const data = await queryPromise(query, value);

//     if (!data.length) return 0; // No commission data found

//     const commissionRates = {
//       1: "am_commission",
//       2: "pm_commission",
//       3: "double_commission",
//       4: "night_commission",
//       5: "day_commission",
//       6: "triple_commission",
//     };

//     const commissionField = commissionRates[service];
//     if (!commissionField) return 0;

//     const commission = data[0][commissionField] || 0;
//     // console.log("commission",commission)
//     const commissionValue = (commission * (subTotal || 0)) / 100;
//     // console.log(commissionValue)
//     return commissionValue;
//   } catch (error) {
//     console.error("Error in walkerCommission:", error.message);
//     return 0;
//   }
// }

// const previous_earning = async (req, res, next) => {
//   try {
//     const walkerId = req.body.id;
//     const todayDate = moment().format("YYYY-MM-DD");

//     const query = `SELECT * FROM users WHERE id = ?`;
//     const value = [walkerId];
//     const result1 = await queryPromise(query, value);

//     const walkerLoginStatus = result1[0].walker_login_status;
//     if (walkerLoginStatus !== "enabled") {
//       return res.status(500).json({
//         code: 500,
//         code_status: 202,
//         status: false,
//         message: "Account is temporarily disabled",
//       });
//     }

//     const query1 = `SELECT booking_master.bookingId FROM booking_master
//      JOIN owner_walker_mapping ON booking_master.bookingId = owner_walker_mapping.bookingId
//      JOIN users AS owner ON owner.id = owner_walker_mapping.ownerId
//      JOIN users AS walker ON walker.id = owner_walker_mapping.walkerId
//      WHERE owner_walker_mapping.walkerId = ? AND owner_walker_mapping.status = '1'`;
//     const value1 = [walkerId];
//     const bookingResultss = await queryPromise(query1, value1);

//     const bookingIds = bookingResultss.map((packet) => packet.bookingId);

//     // check if bookingIds is empty
//     if (bookingIds.length === 0) {
//       return res.status(200).json({
//         code: 200,
//         code_status: 204,
//         status: false,
//         message: "No booking found",
//       });
//     }

//     const data = [];
//     let sameDate = "";

//     const query2 = `SELECT * FROM booking_details
//                         WHERE bookingId IN (?) AND isDeleted = 0 AND is_completed = 1 AND bookingDate <= ? ORDER BY bookingDate ASC`;
//     const value2 = [bookingIds, todayDate];

//     const paymentDetailsResults = await queryPromise(query2, value2);

//     if (paymentDetailsResults.length > 0) {
//       const promises = paymentDetailsResults.map(async (paymentDetails) => {
//         const service = paymentDetails.serviceId;
//         const data1 = {
//           date: moment(paymentDetails.bookingDate).format("YYYY-MM-DD"),
//         };
//         const commissionId = result1[0].walkerband;
//         const subTotal = paymentDetails.booking_amt;

//         // console.log("abc",commissionId)
//         if (commissionId) {
//           const commissionAmt = await walker_commission(
//             commissionId,
//             subTotal,
//             service
//           );
//           data1.amount = subTotal - commissionAmt;
//         } else {
//           data1.amount = subTotal;
//         }

//         return data1;
//       });

//       // Wait for all promises to resolve
//       const results = await Promise.all(promises);

//       // Append results to the data array
//       data.push(...results);
//     }

//     let valueData1 = {};
//     let newValuedata1 = {};
//     let cc = 0;
//     let cc1 = 0;

//     const sortedData = data.sort((a, b) => new Date(b.date) - new Date(a.date));

//     sameDate = todayDate;
//     let valueData = {};

//     let predicted = 0;
//     let earning = 0;

//     if (sortedData.length > 0) {
//       sortedData.forEach((d) => {
//         if (d.date === sameDate) {
//           valueData[d.date] = (valueData[d.date] || 0) + d.amount;
//         } else {
//           sameDate = d.date;
//           valueData[d.date] = d.amount;
//         }
//       });

//       Object.keys(valueData).forEach((key) => {
//         const bindValueDate = moment(key).format("DD");
//         valueData[key] = valueData[key];
//       });

//       let value1 = 0;
//       const sameMonthValue = moment().format("MMM");
//       const month = moment().format("MMM");

//       Object.keys(valueData).forEach((key) => {
//         const databaseMonth = moment(key).format("MMM");
//         if (databaseMonth === month) {
//           cc = 1;
//         }

//         if (valueData1[databaseMonth]) {
//           valueData1[databaseMonth] += valueData[key];
//         } else {
//           valueData1[databaseMonth] = valueData[key];
//         }
//       });

//       value1 = 0;
//       const sameMonthYearValue = moment().format("MMM,YYYY");
//       const monthYear = moment().format("MMM,YYYY");

//       Object.keys(valueData).forEach((key) => {
//         const databaseMonthYear = moment(key).format("MMM,YYYY");
//         if (databaseMonthYear === monthYear) {
//           cc1 = 1;
//         }

//         if (newValuedata1[databaseMonthYear]) {
//           newValuedata1[databaseMonthYear] += valueData[key];
//         } else {
//           newValuedata1[databaseMonthYear] = valueData[key];
//         }
//       });
//     } else {
//       valueData = {};
//       valueData1 = {};
//       newValuedata1 = {};
//     }

//     const newValuedata2 = {};
//     if (newValuedata1) {
//       Object.keys(newValuedata1).forEach((key11) => {
//         let newval1 = parseInt(newValuedata1[key11]);
//         if (newval1 !== newValuedata1[key11]) {
//           newValuedata1[key11] = parseFloat(newValuedata1[key11]).toFixed(2);
//         }
//         newValuedata1[key11] = newValuedata1[key11].toString();
//         newValuedata2[key11] = newValuedata1[key11];
//       });
//     }

//     if (cc1 === 0) {
//       newValuedata1[moment().format("MMM,YYYY")] = 0;
//       predicted = 0;
//       earning = 0;
//     } else {
//       earning = newValuedata1[moment().format("MMM,YYYY")];
//       let newval1 = parseInt(earning);
//       if (newval1 !== earning) {
//         earning = parseFloat(earning).toFixed(2);
//       }

//       const endDate = moment().format("YYYY-MM-DD");
//       const startDate = moment().startOf("month").format("YYYY-MM-DD");
//       const days = moment(endDate).diff(startDate, "days") + 1;

//       const noFullWeeks = Math.floor(days / 7);
//       const noRemainingDays = days % 7;
//       const theFirstDayOfWeek = moment(startDate).isoWeekday();
//       const theLastDayOfWeek = moment(endDate).isoWeekday();

//       let workingDays = noFullWeeks * 5;

//       if (noRemainingDays > 0) {
//         workingDays += noRemainingDays;
//       }

//       let predicted =
//         (newValuedata1[moment().format("MMM,YYYY")] *
//           (21 - (noRemainingDays > 0 ? noRemainingDays : 0))) /
//         workingDays;
//       let newval = parseInt(predicted);

//       if (newval !== predicted) {
//         predicted = parseFloat(predicted).toFixed(0);
//       }

//       return res.status(200).json({
//         code: 200,
//         code_status: 200,
//         status: true,
//         data: newValuedata2,
//         workingDays,
//         earning: earning.toString(),
//         predicted: predicted.toString(),
//         newdata: newValuedata2,
//         data_better_format: Object.keys(newValuedata2).map((aKey) => ({
//           month_name: aKey,
//           month_total: newValuedata2[aKey],
//         })),
//       });
//     }
//   } catch (error) {
//     res.status(500).json({ message: error?.message });
//   }
// };

async function walker_commission(commissionId, subTotal, service) {
  try {
    // console.log("subTotal",commissionId)

    const query = `SELECT * FROM perference WHERE id = ?`;
    const value = [commissionId];
    const data = await queryPromise(query, value);

    if (!data.length) return 0; // No commission data found

    const commissionRates = {
      1: "am_commission",
      2: "pm_commission",
      3: "double_commission",
      4: "night_commission",
      5: "day_commission",
      6: "triple_commission",
    };

    const commissionField = commissionRates[service];
    if (!commissionField) return 0;

    const commission = data[0][commissionField] || 0;
    // console.log("commission",commission)
    const commissionValue = (commission * (subTotal || 0)) / 100;
    // console.log(commissionValue)
    return commissionValue;
  } catch (error) {
    console.error("Error in walkerCommission:", error.message);
    return 0;
  }
}
const previous_earning = async (req, res, next) => {
  try {
    const walkerId = req.body.id;
    const todayDate = moment().format("YYYY-MM-DD");

    // Fetch walker details
    const query = `SELECT * FROM users WHERE id = ?`;
    const walkerDetails = await queryPromise(query, [walkerId]);

    if (
      !walkerDetails.length ||
      walkerDetails[0].walker_login_status !== "enabled"
    ) {
      return res.status(500).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "Account is temporarily disabled",
      });
    }

    // Fetch associated bookings
    const bookingsQuery = `
      SELECT booking_master.bookingId FROM booking_master
      JOIN owner_walker_mapping ON booking_master.bookingId = owner_walker_mapping.bookingId
      WHERE owner_walker_mapping.walkerId = ? AND owner_walker_mapping.status = '1'
    `;
    const bookingResults = await queryPromise(bookingsQuery, [walkerId]);

    if (!bookingResults.length) {
      return res.status(200).json({
        code: 200,
        code_status: 204,
        status: false,
        message: "No booking found",
      });
    }

    const bookingIds = bookingResults.map((b) => b.bookingId);

    // Fetch payment details
    const paymentDetailsQuery = `
      SELECT * FROM booking_details 
      WHERE bookingId IN (?) AND isDeleted = 0 AND is_completed = 1 AND bookingDate <= ? 
      ORDER BY bookingDate ASC
    `;
    const paymentDetailsResults = await queryPromise(paymentDetailsQuery, [
      bookingIds,
      todayDate,
    ]);

    if (!paymentDetailsResults.length) {
      return res.status(200).json({
        code: 200,
        code_status: 204,
        status: false,
        message: "No payment details found",
      });
    }

    // Process payment details and calculate earnings
    const data = [];
    for (const payment of paymentDetailsResults) {
      const service = payment.serviceId;
      const subTotal = payment.booking_amt;
      const commissionId = walkerDetails[0].walkerband;

      let commissionAmt = 0;

      if (commissionId) {
        commissionAmt = await walker_commission(
          commissionId,
          subTotal,
          service
        );
      }

      const netAmount = subTotal - commissionAmt;

      if (netAmount > 0) {
        data.push({
          date: moment(payment.bookingDate).format("YYYY-MM-DD"),
          amount: netAmount.toFixed(2), // Ensure amount is a string with 2 decimal places
        });
      }
    }

    if (!data.length) {
      return res.status(200).json({
        code: 200,
        code_status: 204,
        status: false,
        message: "No earnings found",
      });
    }

    // Group earnings by month and calculate predicted values
    const earningsByMonth = data.reduce((acc, payment) => {
      const monthYear = moment(payment.date).format("MMM,YYYY");
      acc[monthYear] = (acc[monthYear] || 0) + parseFloat(payment.amount);
      return acc;
    }, {});

    const currentMonthYear = moment().format("MMM,YYYY");
    let earning = earningsByMonth[currentMonthYear] || 0;

    const startDate = moment().startOf("month");
    const daysPassed = moment(todayDate).diff(startDate, "days") + 1;

    const workingDaysInMonth = 21; // Assume 21 working days in a month
    let predicted = (earning / daysPassed) * workingDaysInMonth;

    // Format and sort the results
    const formattedData = Object.keys(earningsByMonth)
      .map((monthYear) => ({
        month_name: monthYear,
        month_total: earningsByMonth[monthYear].toFixed(2).toString(), // Format as string with 2 decimal places
      }))
      .sort((a, b) =>
        moment(b.month_name, "MMM,YYYY").diff(moment(a.month_name, "MMM,YYYY"))
      ); // Sort in descending order

    const sortedEarningsByMonth = Object.fromEntries(
      Object.entries(earningsByMonth)
        .sort(([a], [b]) => moment(b, "MMM,YYYY").diff(moment(a, "MMM,YYYY"))) // Sort in descending order
        .map(([monthYear, total]) => [monthYear, total.toFixed(2).toString()]) // Format as string with 2 decimal places
    );

    const currentMonthEarning = formattedData.find(
      (item) => item.month_name === currentMonthYear
    ) || {
      month_name: currentMonthYear,
      month_total: (earningsByMonth[currentMonthYear] || 0)
        .toFixed(2)
        .toString(), // Format as string with 2 decimal places
    };

    // Return the response
    return res.status(200).json({
      code: 200,
      code_status: 200,
      status: true,
      data: sortedEarningsByMonth,
      earning: currentMonthEarning.month_total,
      predicted: predicted.toFixed(2).toString(), // Format as string with 2 decimal places
      newdata: sortedEarningsByMonth,
      data_better_format: formattedData,
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({ message: error.message });
  }
};

// cancel_walker_booking
const cancel_walker_booking = async (req, res, next) => {
  try {
    const currentDate = new Date().toISOString().slice(0, 19).replace("T", " ");
    const bookingDate = req.body.bookingDate;
    const walkerId = req.body.walkerId;
    const bookingId = req.body.bookingId;

    const query1 = `SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?`;
    const value1 = [walkerId, bookingId];
    const result = await queryPromise(query1, value1);

    if (result.length !== 0) {
      const ownerId = result[0].ownerId;

      connection.query(
        "SELECT * FROM booking_details WHERE bookingId = ? AND bookingDate = ?",
        [bookingId, bookingDate],
        async (err, bookingData) => {
          if (err) {
            console.error("MySQL error: ", err);
            return res.status(500).json({
              code: 500,
              code_status: 203,
              status: false,
              data: "Internal Server Error",
            });
          }
          const day = bookingData[0].bookingDay;
          if (bookingData.length > 0) {
            const weekday = new Date(
              bookingData[0].bookingDate
            ).toLocaleDateString("en-US", { weekday: "short" });
            const dateday = new Date(
              bookingData[0].bookingDate
            ).toLocaleDateString("en-US", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });

            connection.query(
              "SELECT COUNT(*) as booking_count FROM booking_details WHERE userId = ? AND bookingId = ?",
              [ownerId, req.body.bookingId],
              async (err, countResult) => {
                if (err) {
                  console.error("MySQL error: ", err);
                  return res.status(500).json({
                    code: 500,
                    code_status: 203,
                    status: false,
                    data: "Internal Server Error",
                  });
                }

                const bookingCount = countResult[0].booking_count;
                let deleteBooking = 0;

                try {
                  const updateResult = await queryPromise(
                    "UPDATE booking_details SET isDeleted = 1 WHERE userId = ? AND bookingId = ? AND bookingDate = ?",
                    [ownerId, bookingId, bookingDate]
                  );

                  deleteBooking = updateResult.affectedRows;

                  if (deleteBooking !== 0) {
                    //  notification
                    const walkerCheckQuery = `select name as walker,deviceToken,userType from users where id = ?`;

                    const ownerCheckQuery = `select name as owner,deviceToken,userType from users where id = ?`;

                    const walkerValues = [walkerId];

                    const ownerValues = [ownerId];

                    const walkerRes = await queryPromise(
                      walkerCheckQuery,
                      walkerValues
                    );

                    const ownerRes = await queryPromise(
                      ownerCheckQuery,
                      ownerValues
                    );

                    const ownerName = ownerRes[0].owner;
                    const walkerName = walkerRes[0].walker;

                    const regOwnerId = [ownerRes[0]?.deviceToken];

                    const ownerPayload = {
                      notification: {
                        title: "Booking Cancelled",
                        body: `Your booking has been Cancelled by ${walkerName} for ${day}, ${bookingDate}.`,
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
                        body: `You have Cancelled the booking of ${ownerName} for ${day}, ${bookingDate}.`,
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

                    return res.status(200).json({
                      code: 200,
                      code_status: 200,
                      status: true,
                      data: "Booking Deleted Successfully",
                    });
                  } else {
                    return res.status(500).json({
                      code: 500,
                      code_status: 203,
                      status: false,
                      data: "No changes have been made",
                    });
                  }
                } catch (updateError) {
                  console.error("MySQL error: ", updateError);
                  return res.status(500).json({
                    code: 500,
                    code_status: 203,
                    status: false,
                    data: "Internal Server Error",
                  });
                }
              }
            );
          } else {
            return res.status(500).json({
              code: 500,
              code_status: 203,
              status: false,
              data: `Booking already cancelled ${bookingDate}`,
            });
          }
        }
      );
    } else {
      return res.status(500).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "Booking already cancelled",
      });
    }
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ message: error?.message });
  }
};

// Transaction details
const my_transaction_details = async (req, res, next) => {
  try {
    const { id, date_range } = req.body;
    const data = [];
    const transaction = [];

    const date_month_dateTime = moment("01," + date_range, "DD,MMMM,YYYY");
    date_month_dateTime.set({ hour: 0, minute: 0, second: 0, millisecond: 0 });
    const date_month_dateTime_end = date_month_dateTime.clone().add(1, "month");

    const timestamp_start = date_month_dateTime.unix();
    const timestamp_end = date_month_dateTime_end.unix();

    const bookingdata = await queryPromise(
      "SELECT * FROM booking_master WHERE userId = ?",
      [id]
    );
    const bookingIDs_arr = bookingdata.map((d) => d.bookingId);

    const paymentdetails = await queryPromise(
      `
      SELECT * FROM booking_payments
      WHERE bookingId IN (?) AND transactionId != '' AND createdOn >= ? AND createdOn < ?
      ORDER BY createdOn ASC
    `,
      [bookingIDs_arr, timestamp_start, timestamp_end]
    );

    const returnedData = [];
    const paymentIDs = paymentdetails.map((aRec) => aRec.uniqueId);

    const found_bookings = await queryPromise(
      `
      SELECT * FROM booking_details
      WHERE createdPaymentId IN (?) AND isDeleted = 0
      ORDER BY bookingDate ASC
    `,
      [paymentIDs]
    );

    let last_used_sunday_dateString = null;
    let thisWeekTotalAmount = 0;
    let all_bookings_total_Amount = 0;

    for (const aBooking of found_bookings) {
      const walker_id = (
        await queryPromise(
          "SELECT walkerId FROM owner_walker_mapping WHERE bookingId = ?",
          [aBooking.bookingId]
        )
      )[0].walkerId;
      const walker_name =
        (
          await queryPromise("SELECT name FROM users WHERE id = ?", [walker_id])
        )[0]?.name || "-";

      const owner_name =
        (await queryPromise("SELECT name FROM users WHERE id = ?", [id]))[0]
          ?.name || "-";

      const dogs_ids = found_bookings.flatMap((booking) =>
        booking.dogsid.split(",")
      );
      const dogs_data = await queryPromise(
        `
        SELECT dogName FROM dogs WHERE id IN (?)
      `,
        [dogs_ids]
      );

      const dogs_names = dogs_data.map((dog) => dog.dogName).join(", ");
      const date_key = aBooking.bookingDate;
      // const dataToAdd = {
      //   id: aBooking.uniqueId,
      //   bookingDate: moment(aBooking.bookingDate).format("DD-MM-YYYY (ddd)"),
      //   bookingDay: aBooking.bookingDay,
      //   serviceId: aBooking.serviceId,
      //   serviceName: aBooking.serviceName === "Day Care" ? "Daycare" : aBooking.serviceName,
      //   bookingId: aBooking.bookingId,
      //   amount: `£ ${aBooking.subTotal}`,
      //   walker_name: walker_name,
      //   transactionId: paymentdetails.find(aRec => aRec.uniqueId === aBooking.createdPaymentId)?.uniqueId || "",
      // };
      const dataToAdd = {
        amount: `£ ${aBooking.subTotal}`,
        bookingDate: moment(aBooking.bookingDate).format("DD-MM-YYYY (ddd)"),
        bookingDay: aBooking.bookingDay,
        bookingId: aBooking.bookingId,
        dogs_name: dogs_names,
        owner_name: owner_name,
        serviceId: aBooking.serviceId,
        serviceName:
          aBooking.serviceName === "Day Care"
            ? "Daycare"
            : aBooking.serviceName,
      };

      if (
        moment(aBooking.bookingDay, "ddd").format("ddd").toLowerCase() === "mon"
      ) {
        date_month_dateTime.add(1, "week");
      }

      const sundayDateObj = moment(aBooking.bookingDate).startOf("isoWeek");
      const sundayDateString_start = sundayDateObj.format("DD-MM-YYYY");
      const sundayDateString_end = sundayDateObj
        .clone()
        .add(6, "days")
        .format("DD-MM-YYYY");
      const sundayDateString = `From ${sundayDateString_start} To ${sundayDateString_end}`;

      if (sundayDateString !== last_used_sunday_dateString) {
        thisWeekTotalAmount = 0;
        returnedData.push({
          bookings: [],
          total: `£ ${thisWeekTotalAmount.toFixed(2)}`,
          week_date_string: sundayDateString,
        });

        last_used_sunday_dateString = sundayDateString;
      }

      thisWeekTotalAmount += aBooking.subTotal;
      all_bookings_total_Amount += aBooking.subTotal;

      returnedData[returnedData.length - 1].bookings.push(dataToAdd);
      returnedData[
        returnedData.length - 1
      ].total = `£ ${thisWeekTotalAmount.toFixed(2)}`;
    }

    if (returnedData.length > 0) {
      const totalAmount = `£ ${all_bookings_total_Amount.toFixed(2)}`;
      const returnedTree = { details: returnedData, total: totalAmount };
      res.json({
        code: 200,
        code_status: 200,
        status: true,
        data: returnedTree,
      });
    } else {
      res.json({
        code: 500,
        code_status: 204,
        status: false,
        message: "No details found",
      });
    }
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ code: 500, status: false, message: "Internal Server Error" });
  }
};

// resign_admin_walker
const resign_admin_walker = async (req, res, next) => {
  try {
    const { bookingDate, bookingId, uniqueId, walkerId } = req.body;

    const date = new Date().toISOString().slice(0, 19).replace("T", " ");

    const [walkerExist] = await queryPromise(
      "SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?",
      [walkerId, bookingId]
    );

    if (walkerExist) {
      const ownerId = walkerExist.ownerId;
      const [bookingExist] = await queryPromise(
        "SELECT * FROM booking_details WHERE uniqueId = ?",
        [uniqueId]
      );

      if (bookingExist) {
        if (bookingExist.isDeleted === 1) {
          res.status(200).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "Booking already reassigned to admin",
          });
          return;
        }

        const time = Math.floor(Date.now() / 1000);
        const dgBookingId = "dg" + time;

        const booking = await queryPromise(
          "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [
            dgBookingId,
            ownerId,
            "normal",
            0,
            bookingExist.subTotal,
            1,
            bookingDate,
            bookingDate,
            time,
          ]
        );

        if (booking.affectedRows > 0) {
          const accountExists = await queryPromise(
            'SELECT * FROM userAccount WHERE ownerid = ? AND mandateid != ""',
            [ownerId]
          );

          if (accountExists.length > 0) {
            const mandateid = accountExists[0].mandateid;

            const insertData = {
              userId: bookingExist.userId,
              bookingId: booking.insertId,
              serviceId: bookingExist.serviceId,
              serviceName: bookingExist.serviceName,
              rate: bookingExist.rate,
              numOfDogs: bookingExist.numOfDogs,
              dogsid: bookingExist.dogsid,
              subTotal: bookingExist.subTotal,
              bookingDate: bookingExist.bookingDate,
              bookingDay: bookingExist.bookingDay,
              pickup: bookingExist.pickup,
              dropOff: bookingExist.dropOff,
              isFulfilled: bookingExist.isFulfilled,
              isDeleted: bookingExist.isDeleted,
              createdOn: bookingExist.createdOn,
              is_completed: bookingExist.is_completed,
            };

            const insertBooking = await queryPromise(
              "INSERT INTO booking_details SET ?",
              insertData
            );

            const acceptBooking = await queryPromise(
              "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
              [ownerId, walkerId, booking.insertId, 0, date, 1, date]
            );

            const query1 = `UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND userId = ? AND bookingStartDate = ?`;
            const value1 = [booking.insertId, bookingId, ownerId, bookingDate];
            await queryPromise(query1, value1);

            const updateBooking = await queryPromise(
              "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
              [uniqueId]
            );

            const currentTimestamp = new Date();
            const formattedCurrentTimestamp = currentTimestamp
              .toISOString()
              .slice(0, 19)
              .replace("T", " ");
            const unixTimestamp = Math.floor(currentTimestamp / 1000);

            const walkerNameQuery = `SELECT name FROM users WHERE id = ?`;
            const [walkerName] = await queryPromise(walkerNameQuery, [
              walkerId,
            ]);

            const Newmessage = `${walkerName?.name} has assigned this booking to Admin.`;

            const adminNotificationQuery = `
              INSERT INTO admin_notification (bookingid, walkerId, ownerid, assigned, title, message, createdOn, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `;

            const adminNotificationValues = [
              booking.insertId,
              walkerId,
              ownerId,
              0,
              "Booking Assigned",
              Newmessage,
              unixTimestamp,
              formattedCurrentTimestamp,
            ];

            await queryPromise(adminNotificationQuery, adminNotificationValues);

            const walkerCheckQuery = `SELECT deviceToken, userType FROM users WHERE id = ?`;
            const ownerCheckQuery = `SELECT id, deviceToken, userType FROM users WHERE id = ?`;

            const walkerValues = [walkerId];
            const ownerValues = [ownerId];

            const [walkerRes] = await queryPromise(
              walkerCheckQuery,
              walkerValues
            );
            const [ownerRes] = await queryPromise(ownerCheckQuery, ownerValues);

            if (ownerRes && walkerRes) {
              const regWalkerId = [walkerRes.deviceToken];

              const walkerPayload = {
                notification: {
                  title: "Booking has been assigned to Admin",
                  body: `You have successfully re-assigned the booking to the admin.`,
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
                booking.insertId,
                "walker"
              );

              res.status(200).json({
                code: 200,
                code_status: 200,
                status: true,
                data: "Booking reassign to admin Successfully",
              });
            } else {
              res.status(200).json({
                code: 500,
                code_status: 203,
                status: false,
                data: "No data found",
              });
            }
          } else {
            res.status(200).json({
              code: 500,
              code_status: 203,
              status: false,
              data: "No account found for owner",
            });
          }
        } else {
          res.status(200).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "Error creating booking in booking_master table",
          });
        }
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "No booking found for the provided uniqueId",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "No matching record found in owner_walker_mapping table",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// resign_otherwalker_walker
const resign_otherwalker_walker = async (req, res, next) => {
  try {
    const { bookingdate, bookingId, uniqueId, walkerId, walkersId } = req.body;

    const date = new Date().toISOString().slice(0, 19).replace("T", " ");

    const [walkerExist] = await queryPromise(
      "SELECT * FROM owner_walker_mapping WHERE walkerId = ? AND bookingId = ?",
      [walkerId, bookingId]
    );

    if (walkerExist) {
      const ownerId = walkerExist.ownerId;
      const [bookingExist] = await queryPromise(
        "SELECT * FROM booking_details WHERE uniqueId = ?",
        [uniqueId]
      );

      if (bookingExist) {
        if (bookingExist.isDeleted === 1) {
          res.status(200).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "Booking already reassigned to admin",
          });
          return;
        }

        const time = Math.floor(Date.now() / 1000);
        const dgBookingId = "dg" + time;

        const booking = await queryPromise(
          "INSERT INTO booking_master (dgBookingId, userId, bookingType, isEveryWeek, bookingValue, status, bookingStartDate, bookingEndDate, createdOn) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [
            dgBookingId,
            ownerId,
            "normal",
            0,
            bookingExist.subTotal,
            1,
            bookingdate,
            bookingdate,
            time,
          ]
        );

        if (booking.affectedRows > 0) {
          const accountExists = await queryPromise(
            'SELECT * FROM userAccount WHERE ownerid = ? AND mandateid != ""',
            [ownerId]
          );

          if (accountExists.length > 0) {
            const mandateid = accountExists[0].mandateid;

            const insertData = {
              userId: bookingExist.userId,
              bookingId: booking.insertId,
              serviceId: bookingExist.serviceId,
              serviceName: bookingExist.serviceName,
              rate: bookingExist.rate,
              numOfDogs: bookingExist.numOfDogs,
              dogsid: bookingExist.dogsid,
              subTotal: bookingExist.subTotal,
              bookingDate: bookingExist.bookingDate,
              bookingDay: bookingExist.bookingDay,
              pickup: bookingExist.pickup,
              dropOff: bookingExist.dropOff,
              isFulfilled: bookingExist.isFulfilled,
              isDeleted: bookingExist.isDeleted,
              createdOn: bookingExist.createdOn,
              is_completed: bookingExist.is_completed,
            };

            const insertBooking = await queryPromise(
              "INSERT INTO booking_details SET ?",
              insertData
            );

            const acceptBooking = await queryPromise(
              "INSERT INTO owner_walker_mapping (ownerId, walkerId, bookingId, status, created_at, walkerassign_admin, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
              [ownerId, walkersId, booking.insertId, 1, date, 0, date]
            );

            const query1 = `UPDATE booking_payments SET bookingId = ? WHERE bookingId = ? AND userId = ? AND bookingStartDate = ?`;
            const value1 = [booking.insertId, bookingId, ownerId, bookingdate];
            await queryPromise(query1, value1);

            const updateBooking = await queryPromise(
              "UPDATE booking_details SET isDeleted = 1 WHERE uniqueId = ?",
              [uniqueId]
            );

            const currentTimestamp = new Date();
            const formattedCurrentTimestamp = currentTimestamp
              .toISOString()
              .slice(0, 19)
              .replace("T", " ");
            const unixTimestamp = Math.floor(currentTimestamp / 1000);

            const walkerNameQuery = `SELECT name FROM users WHERE id = ?`;
            const [walkerName] = await queryPromise(walkerNameQuery, [
              walkerId,
            ]);

            const Newmessage = `${walkerName?.name} has assigned this booking to Admin.`;

            const query8 = ` UPDATE notificationapi SET is_deleted = 1 WHERE bookingid = ? and userid = ? and title = "New Booking Invitation."`;
            const values8 = [bookingId, walkerId];
            const results = await queryPromise(query8, values8);

            const OldwalkerCheckQuery = `SELECT name as Old, deviceToken, userType FROM users WHERE id = ?`;
            const walkerValues = [walkerId];

            const NewCheckQuery = `SELECT name as new ,id, deviceToken, userType FROM users WHERE id = ?`;
            const ownerValues = [walkersId];

            const OLdwalkerRes = await queryPromise(
              OldwalkerCheckQuery,
              walkerValues
            );
            const newWalkerRes = await queryPromise(NewCheckQuery, ownerValues);

            const NewWalkerName = newWalkerRes[0].new;
            const OldWalkerName = OLdwalkerRes[0].Old;

            if (newWalkerRes?.length > 0 && OLdwalkerRes?.length > 0) {
              const OldwalkerId = [OLdwalkerRes[0]?.deviceToken];
              const OldwalkerPayload = {
                notification: {
                  title: "Booking assigned to other walker",
                  body: `You have assigned booking to ${NewWalkerName}.`,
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
                walkerId,
                bookingId,
                "walker"
              );

              const NewwalkerId = [newWalkerRes[0]?.deviceToken];
              const NewwalkerPayload = {
                notification: {
                  title: "New Booking Invitation.",
                  body: `${OldWalkerName} has assigned a booking to you`,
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
                walkersId,
                booking.insertId,
                "walker"
              );

              res.status(200).json({
                code: 200,
                code_status: 200,
                status: true,
                data: "Booking reasign to other walker Successfully",
              });
            } else {
              res.status(200).json({
                code: 500,
                code_status: 203,
                status: false,
                data: "No data found",
              });
            }
          } else {
            res.status(200).json({
              code: 500,
              code_status: 203,
              status: false,
              data: "No account found for owner",
            });
          }
        } else {
          res.status(200).json({
            code: 500,
            code_status: 203,
            status: false,
            data: "Error creating booking in booking_master table",
          });
        }
      } else {
        res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          data: "No booking found for the provided uniqueId",
        });
      }
    } else {
      res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        data: "No matching record found in owner_walker_mapping table",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// delete_re_occuring_order
const delete_re_occuring_order = async (req, res, next) => {
  try {
    const currentDate = new Date().toISOString().slice(0, 19).replace("T", " ");

    const { bookingDay, bookingId } = req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query1 = `SELECT * FROM users WHERE api_token = ?`;
    const value1 = [token];
    const userResult = await queryPromise(query1, value1);
    // console.log(userResult)
    if (!userResult || userResult.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "User not found",
      });
    }

    const userType = userResult[0].userType;
    const userId = userResult[0].id;

    if (userType === "dog-owner") {
      const query2 = `SELECT * FROM owner_walker_mapping WHERE ownerId = ? AND bookingId = ?`;
      const value2 = [userId, bookingId];
      const mappingResult = await queryPromise(query2, value2);
      const walkerId = mappingResult[0]?.walkerId;

      if (!mappingResult || mappingResult.length === 0) {
        return res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          message: "Wrong Data Pass",
        });
      }
      const query5 = `SELECT * FROM booking_details WHERE userId = ? AND bookingId = ? AND bookingDay = ? AND bookingDate >= ? ORDER BY bookingDate ASC`;
      const value5 = [userId, bookingId, bookingDay, currentDate];
      const deleteDetailsss = await queryPromise(query5, value5);
      // console.log(deleteDetailsss)
      if (deleteDetailsss.length === 0) {
        return res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          message: "Booking not exist",
        });
      }

      const query3 = `SELECT bookingDate FROM booking_details WHERE userId = ? AND bookingId = ? AND bookingDay = ? AND bookingDate >= ? ORDER BY bookingDate ASC`;
      const value3 = [userId, bookingId, bookingDay, currentDate];
      const details = await queryPromise(query3, value3);
      const dates = details;

      const query4 = `update booking_details set isDeleted = 1 WHERE userId = ? AND bookingId = ? AND bookingDay = ?  AND bookingDate >= CURRENT_DATE ORDER BY bookingDate ASC`;
      const value4 = [userId, bookingId, bookingDay];
      const updateDetails = await queryPromise(query4, value4);

      const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0 ;`;
      const total = [bookingId];
      const sumSubtotal = await queryPromise(sumSubTotal, total);
      // console.log(sumSubtotal[0].sum)
      const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
      const BookingValue = [sumSubtotal[0].sum, bookingId];
      const updatedValue = await queryPromise(BookingUpdate, BookingValue);

      // if no future data
      const query6 = `SELECT bookingDate FROM booking_details WHERE userId = ? AND bookingId = ? AND bookingDate >= ? ORDER BY bookingDate ASC`;
      const value6 = [userId, bookingId, currentDate];
      const doDetails = await queryPromise(query6, value6);

      if (!doDetails || doDetails.length === 0) {
        const query4 = `update booking_master set isCancelled = 1 WHERE userId = ? AND bookingId = ? `;
        const value4 = [userId, bookingId];
        const updateDetails = await queryPromise(query4, value4);
      }
      if (updateDetails) {
        const formattedDates = dates
          .map((date) => new Date(date.bookingDate).toISOString().slice(0, 10))
          .join(", ");
        const walkerCheckQuery = `select name as walker,deviceToken,userType from users where id = ?`;

        const ownerCheckQuery = `select name as owner,deviceToken,userType from users where id = ?`;

        const walkerValues = [walkerId];

        const ownerValues = [userId];

        const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

        const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);

        const ownerName = ownerRes[0].owner;
        const walkerName = walkerRes[0].walker;

        const regOwnerId = [ownerRes[0]?.deviceToken];

        const ownerPayload = {
          notification: {
            title: "Booking Cancelled",
            body: `Your booking has been Cancelled by ${walkerName} for ${bookingDay}, ${formattedDates}.`,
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
          userId,
          walkerId,
          bookingId,
          "owner"
        );

        const regWalkerId = [walkerRes[0]?.deviceToken];

        const walkerPayload = {
          notification: {
            title: "Booking Cancelled",
            body: `You have Cancelled the booking of ${ownerName} for ${bookingDay}, ${formattedDates}.`,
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
          userId,
          walkerId,
          bookingId,
          "walker"
        );

        return res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          message: "Booking Deleted Successfully",
        });
      }
    } else {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "This is a Dog Walker",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// edit_re_occuring_order
const edit_re_occuring_order = async (req, res, next) => {
  try {
    const currentDate = new Date().toISOString().slice(0, 19).replace("T", " ");

    const { bookingDay, bookingId, numOfDogs, rate, serviceId, serviceName } =
      req.body;
    const tokenHeader = req.headers.authorization;
    const prefix = "Bearer";
    const token = tokenHeader?.split(" ")[1];

    const resToken = await tokenChecker(tokenHeader);
    if (!resToken) {
      return res.status(200).json({
        code: 500,
        code_status: 202,
        status: false,
        message: "User is not valid",
      });
    }

    const query1 = `SELECT * FROM users WHERE api_token = ?`;
    const value1 = [token];
    const userResult = await queryPromise(query1, value1);
    if (!userResult || userResult.length === 0) {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "User not found",
      });
    }

    const userType = userResult[0].userType;
    const userId = userResult[0].id;

    if (userType === "dog-owner") {
      const query2 = `SELECT * FROM owner_walker_mapping WHERE ownerId = ? AND bookingId = ?`;
      const value2 = [userId, bookingId];
      const mappingResult = await queryPromise(query2, value2);
      const walkerId = mappingResult[0]?.walkerId;

      if (!mappingResult || mappingResult.length === 0) {
        return res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          message: "Wrong Data Pass",
        });
      }

      const query11 = `SELECT bookingDay FROM booking_details WHERE userId = ? AND bookingId = ?`;
      const value11 = [userId, bookingId];
      const mappingResult11 = await queryPromise(query11, value11);
      const oldDay = mappingResult11[0].bookingDay;

      const query3 = `SELECT bookingDate FROM booking_details WHERE userId = ? AND bookingId = ? AND bookingDay = ? AND bookingDate >= CURRENT_DATE()  and isDeleted = 0 ORDER BY bookingDate ASC`;
      const value3 = [userId, bookingId, bookingDay];
      const details = await queryPromise(query3, value3);
      const dates = details;
      const formattedDates = dates
        .map(
          (date) => `'${new Date(date.bookingDate).toISOString().slice(0, 10)}'`
        )
        .join(", ");
      // if (formattedDates.length > 0) {
      //   const query11 = `SELECT booking_details.serviceId, booking_details.serviceName FROM booking_details
      // INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
      // WHERE booking_details.bookingDate IN (${formattedDates}) AND booking_details.serviceId = ? AND booking_details.serviceName = ?
      // AND owner_walker_mapping.walkerId = ? and booking_details.isDeleted = 0`;

      //   const val11 = [serviceId, serviceName, walkerId];

      //   const queryRes11 = await queryPromise(query11, val11);

      //   if (queryRes11.length > 0) {
      //     return res.status(200).json({
      //       code: 500,
      //       code_status: 203,
      //       status: false,
      //       data: "walker already have same booking",
      //     });
      //   }
      // }

      const subtotal = numOfDogs * rate;
      const query4 = `update booking_details set numOfDogs = ?,rate = ?,serviceId = ?, serviceName = ?,subtotal = ?,bookingDay = ? WHERE userId = ? AND bookingId = ? AND bookingDay = ? AND bookingDate >= CURRENT_DATE() `;
      const value4 = [
        numOfDogs,
        rate,
        serviceId,
        serviceName,
        subtotal,
        bookingDay,
        userId,
        bookingId,
        oldDay,
      ];
      const updateDetails = await queryPromise(query4, value4);

      if (updateDetails.changedRows === 0) {
        return res.status(200).json({
          code: 500,
          code_status: 203,
          status: false,
          message: "No changes have been made",
        });
      }

      const sumSubTotal = `SELECT sum(subTotal) as sum FROM booking_details where bookingId = ? and booking_details.isDeleted = 0 ;`;
      const total = [bookingId];
      const sumSubtotal = await queryPromise(sumSubTotal, total);
      // console.log(sumSubtotal[0].sum)
      const BookingUpdate = `update booking_master set bookingValue = ? where bookingid = ?`;
      const BookingValue = [sumSubtotal[0].sum, bookingId];
      const updatedValue = await queryPromise(BookingUpdate, BookingValue);

      // if no future data
      const query6 = `SELECT bookingDate FROM booking_details WHERE userId = ? AND bookingId = ? AND bookingDate >= ? ORDER BY bookingDate ASC`;
      const value6 = [userId, bookingId, currentDate];
      const doDetails = await queryPromise(query6, value6);

      if (!doDetails || doDetails.length === 0) {
        const query4 = `update booking_master set isCancelled = 1 WHERE userId = ? AND bookingId = ? `;
        const value4 = [userId, bookingId];
        const updateDetailss = await queryPromise(query4, value4);
      }
      if (updateDetails) {
        const walkerCheckQuery = `select name as walker,deviceToken,userType from users where id = ?`;

        const ownerCheckQuery = `select name as owner,deviceToken,userType from users where id = ?`;

        const walkerValues = [walkerId];

        const ownerValues = [userId];

        const walkerRes = await queryPromise(walkerCheckQuery, walkerValues);

        const ownerRes = await queryPromise(ownerCheckQuery, ownerValues);

        const ownerName = ownerRes[0].owner;
        const walkerName = walkerRes[0].walker;

        const regOwnerId = [ownerRes[0]?.deviceToken];

        const ownerPayload = {
          notification: {
            title: "Booking Modified",
            body: `You have successfully edited your booking with ${walkerName} for ${bookingDay}.`,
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
          userId,
          walkerId,
          bookingId,
          "owner"
        );

        const regWalkerId = [walkerRes[0]?.deviceToken];

        const walkerPayload = {
          notification: {
            title: "Booking Modified",
            body: `Your booking has been modified by ${ownerName} for ${bookingDay}.`,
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
          userId,
          walkerId,
          bookingId,
          "walker"
        );

        return res.status(200).json({
          code: 200,
          code_status: 200,
          status: true,
          message: "Booking Modified Successfully",
        });
      }
    } else {
      return res.status(200).json({
        code: 500,
        code_status: 203,
        status: false,
        message: "This is a Dog Walker",
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({
      code: 500,
      code_status: 203,
      status: false,
      data: error?.message || "Error updating bookings",
    });
  }
};

// payment

const mobileBookings = async (req, res, next) => {
  try {
    const { mandate, bookingValue, paymentid, walkers } = req.body;

    // Query to get booking start date and amount
    const query4 = `
      SELECT bookingStartDate, userId, amount FROM booking_payments WHERE bookingId = ?;
    `;
    const value4 = [paymentid];

    // Fetch the booking data from the database
    const bookingData = await queryPromise(query4, value4);

    if (bookingData.length === 0) {
      return res.status(404).json({
        code: 200,
        code_status: 200,
        status: true,
        message: "Booking not found",
      });
    }

    const ownerId = bookingData[0].userId;

    // Construct the response
    const response = {
      code: 200,
      code_status: 200,
      status: true,
      message: "Your service is booked",
      bookingId: paymentid,
      ownerId,
      walkersId: Array.isArray(walkers) ? walkers : [walkers],
    };

    return res.status(200).json(response);
  } catch (error) {
    console.error("Unexpected error:", error);

    if (error.response && error.response.status) {
      return res.status(error.response.status).json(error.response.data);
    } else {
      return res.status(500).json({ error: "Internal Server Error" });
    }
  }
};

// pic upload s3 bucket

AWS.config.update({
  accessKeyId: process.env.BUCKET_KEY,
  secretAccessKey: process.env.BUCKET_SECRET_ACCESS_KEY,
  region: process.env.BUCKET_REGION,
});
const s3 = new AWS.S3();

const s3UploadHandler = async (req, res) => {
  try {
    const fileObj = req.file;
    // console.log("fileObj", fileObj);

    if (typeof fileObj === "object") {
      // console.log("typeof fileObj",fileObj)
      const { filename, mimetype, size } = fileObj;
      const fileContent = fs.readFileSync(`uploads/${filename}`);
      const params = {
        Bucket: process.env.S3_BUCKET,
        Key: `${filename?.split(".")[0]}_${Date.now()}.${
          mimetype?.split("/")[1]
        }`,
        Body: fileContent,
        ContentType: mimetype,
        ContentDisposition: "inline",
      };
      const fileData = await s3.upload(params).promise();
      if (fileData) {
        fs.unlink(`uploads/${filename}`, (err) => {
          if (err) throw err;
          console.log("File deleted!");
        });
        res.status(200).send({
          status: 200,
          message: "image uploaded successfully!",
          url: fileData?.Location,
        });
      } else {
        res.status(400).send({
          status: 400,
          message: "image could not be uploaded!",
          url: "",
        });
      }
    } else {
      // console.log("typeof fileObj",typeof fileObj)
      res.status(400).send({
        status: 400,
        message: "Please provide valid file object!",
      });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to upload file" });
  }
};

// delete user by id
// const deleteUserById = (req, res, next) => {
//   try {
//     const id = req.params.id;
//     const query = `UPDATE users SET isDeleted = 1 WHERE id = ${id}`;

//     connection.query(query, (error, results) => {
//       if (error) {
//         console.error(error);
//         res.status(500).json({
//           code: 500,
//           code_status: 500,
//           status: false,
//           message: "Error updating user",
//         });
//       } else if (results.affectedRows === 0) {
//         res.status(404).json({
//           code: 404,
//           code_status: 404,
//           status: false,
//           message: "User Not Found",
//         });
//       } else {
//         res.json({
//           code: 200,
//           code_status: 200,
//           status: true,
//           message: "User Deleted Successfully",
//         });
//       }
//     });
//   } catch (error) {
//     res.status(500).json({
//       code: 500,
//       code_status: "error",
//       status: "error",
//       message: error.message,
//     });
//   }
// };

const deleteUserById = async (req, res) => {
  const id = req.params.id;

  try {
    await queryPromise("START TRANSACTION");

    const [user] = await queryPromise("SELECT * FROM users WHERE id = ?", [id]);

    if (!user || user.length === 0) {
      await queryPromise("ROLLBACK");
      return res
        .status(404)
        .json({ code: 404, status: false, message: "User Not Found" });
    }

    const columns = [
      "id",
      "name",
      "email",
      "password",
      "mobileNumber",
      "whatsupNumber",
      "thumbProfilePicture",
      "profilePicture",
      "identityNumber",
      "identityImage",
      "isDeleted",
      "api_token",
      "remember_token",
      "userType",
      "isDogWalker",
      "latitude",
      "longitude",
      "address_line",
      "address",
      "address_line1",
      "address_line2",
      "house_number",
      "street_name",
      "posttown",
      "country",
      "postcode",
      "walkerband",
      "ownerDiscount",
      "discount_from",
      "discount_to",
      "gcmId",
      "gcmUpdatedAt",
      "fcm_token",
      "fcm_token_updated_at",
      "appVersion",
      "deviceToken",
      "tokenUpdatedAt",
      "badgeCount",
      "web_player_id",
      "client_status",
      "walker_login_status",
      "hide_in_walkers_list",
    ];

    const values = columns.map((col) => user[col] || null);
    values[columns.indexOf("isDeleted")] = 1;

    const sql = `
      INSERT INTO deletedUsers (${columns.join(", ")})
      VALUES (${columns.map(() => "?").join(", ")})
    `;

    await queryPromise(sql, values);

    await queryPromise("DELETE FROM users WHERE id = ?", [id]);

    await queryPromise("COMMIT");

    res.json({ code: 200,code_status: 200, status: true, message: "User Deleted Successfully" });
  } catch (error) {
    await queryPromise("ROLLBACK");
    console.error(error);
    res
      .status(500)
      .json({ code: 500,code_status: 200, status: false, message: "Error processing request" });
  }
};

// previous earning details
const previousEarningDetails = async (req, res) => {
  const dateRange = req.body.date_range;
  const walkerId = req.body.id;

  const [startMonthName, startYear] = dateRange.split(",");
  const startMonth = moment().month(startMonthName).format("M");
  const dateStart = moment(`${startYear}-${startMonth}`, "YYYY-M")
    .startOf("month")
    .format("YYYY-MM-DD");
  const dateEnd = moment(dateStart)
    .add(1, "month")
    .startOf("month")
    .format("YYYY-MM-DD");

  const query = `SELECT * FROM users WHERE id = ?`;
  const value = [walkerId];
  const result1 = await queryPromise(query, value);
  const bookingIDsArr = [];

  const bookingQuery = `
    SELECT booking_master.bookingId, owner.name as owner_name, walker.name as walker_name,
           owner_walker_mapping.bookingId, owner_walker_mapping.status, owner_walker_mapping.walkerId
    FROM owner_walker_mapping
    JOIN booking_master ON booking_master.bookingId = owner_walker_mapping.bookingId
    JOIN users AS owner ON owner.id = owner_walker_mapping.ownerId
    JOIN users AS walker ON walker.id = owner_walker_mapping.walkerId
    WHERE owner_walker_mapping.walkerId = ?
      AND owner_walker_mapping.status = '1'
  `;

  connection.query(bookingQuery, [walkerId], (err, bookingData) => {
    if (err)
      return res
        .status(500)
        .json({ status: false, message: "Database query error1" });

    bookingData.forEach((d) => bookingIDsArr.push(d.bookingId));

    if (bookingIDsArr.length === 0) {
      return res.json({
        code: 200,
        code_status: 200,
        status: true,
        data: { details: [], total: "£ 0.00" },
      });
    }

    const paymentQuery = `
      SELECT booking_details.bookingId, booking_details.bookingDate, booking_details.bookingDay,
             booking_details.serviceId, booking_details.serviceName, booking_details.booking_amt, 
             booking_details.dogsid, booking_details.userId, users.name as ownerName
      FROM booking_details
      INNER JOIN users ON users.id = booking_details.userId
      WHERE booking_details.bookingId IN (?)
        AND booking_details.isDeleted = 0
        AND booking_details.is_completed = 1
        AND booking_details.bookingDate >= ?
        AND booking_details.bookingDate < ?
      ORDER BY booking_details.bookingDate ASC
    `;

    connection.query(
      paymentQuery,
      [bookingIDsArr, dateStart, dateEnd],
      (err, paymentDetails) => {
        if (err)
          return res
            .status(500)
            .json({ status: false, message: "Database query error2" });

        const fetchDogNames = (dogIds, callback) => {
          const dogIdsArray = dogIds.split(",");

          const dogQuery = `
            SELECT GROUP_CONCAT(dogName SEPARATOR ', ') AS dogNames
            FROM dogs
            WHERE id IN (?)
          `;
          connection.query(dogQuery, [dogIdsArray], (err, results) => {
            if (err) return callback(err);
            callback(null, results[0].dogNames);
          });
        };

        const returnedData = {};
        let allBookingsTotalAmount = 0;

        const fetchDogNamesPromises = paymentDetails.map((details) => {
          return new Promise((resolve, reject) => {
            fetchDogNames(details.dogsid, (err, dogNames) => {
              if (err) return reject(err);

              const bookingDate = moment(details.bookingDate).format(
                "DD-MM-YYYY (ddd)"
              );
              const serviceName =
                details.serviceName === "Day Care"
                  ? "Daycare"
                  : details.serviceName;

              let amountTotal = details.booking_amt;
              const commissionId = result1[0].walkerband;
              if (commissionId) {
                // Compute commission
                walker_commission(
                  commissionId,
                  details.booking_amt,
                  details.serviceId
                )
                  .then((commissionAmount) => {
                    amountTotal = details.booking_amt - commissionAmount;

                    const bookingDateObj = moment(details.bookingDate);
                    const sundayDateStart = bookingDateObj
                      .clone()
                      .startOf("week")
                      .format("DD-MM-YYYY");
                    const sundayDateEnd = bookingDateObj
                      .clone()
                      .endOf("week")
                      .format("DD-MM-YYYY");
                    const weekRange = `From ${sundayDateStart} To ${sundayDateEnd}`;

                    if (!returnedData[weekRange]) {
                      returnedData[weekRange] = { bookings: [], total: 0 };
                    }

                    returnedData[weekRange].bookings.push({
                      bookingDate: bookingDate,
                      bookingDay: details.bookingDay,
                      serviceId: details.serviceId,
                      serviceName: serviceName,
                      bookingId: details.bookingId,
                      owner_name: details.ownerName,
                      dogsid: details.dogsid,
                      dogs_name: dogNames,
                      amount: `£ ${amountTotal.toFixed(2)}`,
                    });

                    returnedData[weekRange].total += amountTotal;
                    allBookingsTotalAmount += amountTotal;
                    resolve();
                  })
                  .catch(reject);
              } else {
                resolve();
              }
            });
          });
        });

        Promise.all(fetchDogNamesPromises)
          .then(() => {
            const returnedDataFormatted = Object.keys(returnedData).map(
              (dateString) => ({
                week_date_string: dateString,
                bookings: returnedData[dateString].bookings,
                total: `£ ${returnedData[dateString].total.toFixed(2)}`,
              })
            );

            const totalAmount = `£ ${allBookingsTotalAmount.toFixed(2)}`;
            const returnedTree = {
              details: returnedDataFormatted,
              total: totalAmount,
            };

            res.json({
              code: 200,
              code_status: 200,
              status: true,
              data: returnedTree,
            });
          })
          .catch((err) => {
            res
              .status(500)
              .json({ status: false, message: "Error fetching dog names" });
          });
      }
    );
  });
};

const redirectcustomer = async (req, res) => {
  try {
    const client = gocardless(
      process.env.GoCardlessAccessToken,
      constants.Environments.Live
    );

    const flowId = req.query.redirect_flow_id;

    const query = "SELECT ownerid FROM userAccount WHERE flowid = ?";
    const resID = await queryPromise(query, [flowId]);
    const ownerId = resID[0].ownerid;

    const query1 = "SELECT email FROM users WHERE id = ?";
    const resID1 = await queryPromise(query1, [ownerId]);
    const session_token = resID1[0].email;

    // const redirectFlow = await client.redirectFlows.complete(flowId, {
    //   params: {
    //     session_token: session_token
    //   }
    // });

    // console.log(">>>>?????????????????>>>",flowId)
    // console.log(">>>>?????????????????>>>",session_token)

    const redirectFlow = await client.redirectFlows.complete(flowId, {
      session_token: session_token,
    });

    if (redirectFlow.links.mandate) {
      const mandateId = redirectFlow.links.mandate;
      const customerId = redirectFlow.links.customer;
      const confirmationUrl = redirectFlow.confirmation_url;

      const currentDate = new Date();
      const istDate = new Date(
        currentDate.getTime() + (5 * 60 + 30) * 60000 // Add 5 hours 30 minutes to UTC for IST
      );
      const istDateString = istDate
        .toISOString()
        .slice(0, 19)
        .replace("T", " ");

      connection.query(
        "UPDATE userAccount SET mandateid = ?, customerid = ?,created_at = ? WHERE flowid = ?",
        [mandateId, customerId, istDateString, flowId],
        (error, results) => {
          if (error) {
            console.error("Error updating database:", error);
            return res
              .status(500)
              .json({
                code: 500,
                status: false,
                message: "Database update failed",
              });
          }
          return res.status(200).json({
            code: 200,
            status: true,
            code_status: 200,
            link: confirmationUrl,
            mandate: mandateId,
          });
        }
      );
    } else {
      connection.query(
        "DELETE FROM userAccount WHERE flowid = ?",
        [flowId],
        (error, results) => {
          if (error) {
            console.error("Error deleting from database:", error);
            return res
              .status(500)
              .json({
                code: 500,
                status: false,
                message: "Failed to delete record",
              });
          }
          return res.status(203).json({
            code: 500,
            status: true,
            code_status: 203,
            message: "Please correct account detail",
          });
        }
      );
    }
  } catch (error) {
    console.error("GoCardless error:", error);
    res
      .status(500)
      .json({
        code: 500,
        status: false,
        message: "Error with GoCardless integration",
      });
  }
};

module.exports = {
  Register,
  previous,
  upcoming,
  userLogin,
  owner_calendar,
  edit_booking,
  deleteDog,
  getDogDetails,
  dog_edit,
  insertDog,
  walker_list,
  walker_list1,
  previous_reoccuring,
  reoccuring_counts,
  user_profile,
  edit_profile,
  Logout,
  create_booking,
  getAddress,
  upcomingOvernight,

  insertPaymentCredentials,
  paymentCredentials,
  getPaymentCredentials,

  my_client,
  view_client_order,
  checkInvites,
  holidays_calendar,
  myHolidays_calendar,
  add_Holidays,
  client_order,
  notifications_new,
  booking_summary,
  acceptall,
  reassign_admin,
  resign_otherwalker,
  my_clients_edit_note,
  holidays_walkers_for_day,
  my_booking,
  my_bookings_listview,
  walker_calendar_booking,
  re_occuring_order,
  re_occuring_order_data,
  check_owner_reoccurring_orders,
  notifications,
  edit_walker_booking,
  cancel_walker_booking_multi_bookings,
  resign_admin_walker_multi_bookings,
  cancelOwner,
  today_booking,
  work_completed,
  holidays_remove_holiday,

  resign_otherwalker_walker_multi_bookings,
  upcomingNormal,
  notification_summary,
  my_transaction_new,
  uploadPic,
  previous_earning,
  cancel_walker_booking,
  my_transaction_details,
  resign_admin_walker,
  resign_otherwalker_walker,
  delete_re_occuring_order,
  edit_re_occuring_order,
  mobileBookings,

  s3UploadHandler,
  deleteUserById,
  previousEarningDetails,
  redirectcustomer,
};
