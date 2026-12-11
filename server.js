const express = require("express");
const axios = require("axios");
const dotenv = require("dotenv");
const bodyParser = require("body-parser");
const cors = require("cors");
const https = require("https");
const fs = require("fs");
const path = require("path");


const HttpException = require("./utils/HttpException.utils");
const errorMiddleware = require("./middleware/error.middleware");
const { logApiHits } = require('./middleware/logger.js');
const bookingRouter = require("./routes/booking.route.js");
const dogusersRouter = require("./routes/dogusers.route.js");
const dogwalkerRouter = require("./routes/dogwalker.route.js");
const discountownerRouter = require("./routes/ownerdiscount.route.js");
const servicesRouter = require("./routes/services.route.js");
const reportRouter = require("./routes/report.route.js");
const notificationRouter = require("./routes/notification.route.js");
const oldUsersRouter = require("./routes/oldUsers.route.js");
const reassignRouter = require("./routes/reassign.route.js");
const makeBookRouter = require("./routes/makeBooking.route.js");
const makeBookDiffRouter = require("./routes/makeBookingDiff.route.js");
const makeBookNightRouter = require("./routes/makeBookOvernight.route.js");
const forgotPassword = require("./routes/forgotPassword.route.js");

const makePayment = require("./routes/payment.route.js");

const mobileApi = require("./routes/mobileEnd.route.js");
 
const notificationglobal = require("./routes/notificationhelp.route.js")
const boarding = require("./routes/boarding.route.js")

// Init express
const app = express();
// Init environment
dotenv.config();
// parse requests of content-type: application/json
// parses incoming requests with JSON payloads
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.urlencoded({ extended: true }));


app.use(logApiHits);

// enabling cors for all requests by using cors middleware
app.use(cors());
// Enable pre-flight
app.options("*", cors());

//View EJs
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// implement socket
const http = require("http");
const server = http.createServer(app);

const port = Number(process.env.PORT || 3331);
// ALL BOOKING
app.use(`/api/v1/booking`, bookingRouter);

// DOG OWNER DETAILS
app.use(`/users`, dogusersRouter);

// DOG WALKER DETAILS
app.use(`/walker`, dogwalkerRouter);

// DISCOUNT-OWNER
app.use(`/discount-Owner`, discountownerRouter);

// SERVICES
app.use(`/Services`, servicesRouter);

// Reports
app.use(`/reports`, reportRouter);

// notification
app.use(`/notification`, notificationRouter);
// old usrs
app.use(`/old`, oldUsersRouter);

// reassign
app.use(`/reassign`, reassignRouter);
// makeBooking
app.use(`/makeBooking`, makeBookRouter);
app.use(`/makeBookDiff`, makeBookDiffRouter);
app.use(`/Overnight`, makeBookNightRouter);

// payment
app.use(`/payment`, makePayment);
// mobile end apis
app.use(`/dogwalker/public/api`, mobileApi);

// forgot password
app.use(`/dogwalker/public`, forgotPassword);

app.use(`/global`, notificationglobal);

app.use(`/api`, boarding)

// 404 error
app.all("*", (req, res, next) => {
  const err = new HttpException(404, "Endpoint Not Found");
  next(err);
});

// Error middleware
app.use(errorMiddleware);

// starting the server
server.listen(port, () => console.log(`🚀 Server running on port ${port}!`));
