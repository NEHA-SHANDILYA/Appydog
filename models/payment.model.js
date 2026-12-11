const mysql = require("mysql");
const gocardless = require("gocardless-nodejs");
const constants = require("gocardless-nodejs/constants");
const connection = require("../config/connection");
const client = gocardless(
  process.env.GoCardlessAccessToken,
  constants.Environments.Live
);
const { queryPromise } = require("../utils/helper/queryExec");
const axios = require("axios");



const makePayment = async (req, res, next) => {
  try {
    const paymentsPayload = req.body;

    const paymentPromises = paymentsPayload.map(async (payment) => {
      const query1 = `SELECT mandateid FROM userAccount WHERE ownerid = ?;`;
      const value1 = [payment.ownerId];
      const [mandateResult] = await queryPromise(query1, value1);

      const paymentDetails = payment.bookingDate.map(async (bookingDate, index) => {
        const data = JSON.stringify({
          payments: {
            amount: payment.amount * 100,
            currency: "GBP",
            metadata: {},
            links: {
              mandate: mandateResult.mandateid,
            },
          },
        });

        const config = {
          method: "post",
          url: "https://api.gocardless.com/payments",
          headers: {
            "GoCardless-Version": "2015-07-06",
            Authorization: `Bearer ${process.env.GoCardlessAccessToken}`,
            "Content-Type": "application/json",
          },
          data: data,
        };

        const axiosResponse = await axios(config);

        // Extract necessary information from the GoCardless response
        const paymentResponse = {
          id: axiosResponse.data.payments.id,
          charge_date: axiosResponse.data.payments.charge_date,
          amount: axiosResponse.data.payments.amount,
          currency: axiosResponse.data.payments.currency,
          mandateId: axiosResponse.data.payments.links.mandate,
          creditorId: axiosResponse.data.payments.links.creditor,
        };

        // Get uniqueId of booking payments
        const query11 = `
          SELECT uniqueId FROM booking_payments WHERE userId = ? AND bookingStartDate = ?;
        `;
        const value11 = [payment.ownerId, bookingDate];
        const [idResult] = await queryPromise(query11, value11);

        if (!idResult || !idResult.uniqueId) {
          console.error("Error getting uniqueId for booking:", bookingDate);
          return null; // Handle the case where uniqueId is not found
        }

        const id = idResult.uniqueId;

        // Update your database with the extracted information
        const query2 = `
          UPDATE booking_payments
          SET amount = ?,
              paymentStatus = ?,
              transactionId = ?,
              paymentDate = ?
          WHERE uniqueId = ?;
        `;
        const value2 = [paymentResponse.amount, 2, paymentResponse.id, paymentResponse.charge_date, id];
        await queryPromise(query2, value2);

        // Mark related bookings as paid (with payment ID)
        const query3 = `
          UPDATE booking_details
          SET isFulfilled = 1,
          createdPaymentId = ?
          WHERE uniqueId = ?;
        `;
        const value3 = [id, payment.uniqueIds[index]];
        await queryPromise(query3, value3);

        // Update customer ID in userAccount
        const query4 = `
          UPDATE userAccount
          SET customerid = ?
          WHERE ownerid = ?;
        `;
        const value4 = [paymentResponse.creditorId, payment.ownerId];
        await queryPromise(query4, value4);

        return paymentResponse;
      });

      const responses = await Promise.all(paymentDetails);
      return responses;
    });

    const allResponses = await Promise.all(paymentPromises);
    const validResponses = allResponses.filter((response) => response !== null);
    res.status(200).json({ message: "Payments done successfully", responses: validResponses });
  } catch (error) {
    if (error.response && error.response.status) {
      res.status(error.response.status).json(error.response.data);
    } else {
      console.error("Unexpected error:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
};




// get payment status
const statusPayment = async (req, res, next) => {
  const { transactionId } = req.params;

  const config = {
    method: "get",
    url: `https://api.gocardless.com/payments/${transactionId}`,
    headers: {
      "GoCardless-Version": "2015-07-06",
      Authorization: `Bearer ${process.env.GoCardlessAccessToken}`,
      "Content-Type": "application/json",
    },
  };

  try {
    const response = await axios(config);
    res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else if (error.request) {
      res.status(500).json({ error: "No response received from the server" });
    } else {
      res.status(500).json({ error: "Request setup error" });
    }
  }
};

module.exports = {
  makePayment,
  statusPayment,
};

