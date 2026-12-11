const connection = require("../../config/connection");
const { queryPromise } = require("./queryExec");

async function bookingValueUpdation(updatedValues) {
  try {
    console.log(updatedValues);

    for (const updatedValue of updatedValues) {
      const { bookingId } = updatedValue;

      const sumSubTotalQuery = "SELECT SUM(subTotal) AS sum FROM booking_details WHERE bookingId = ? and booking_details.isDeleted = 0;";
      const sumSubtotalResult = await queryPromise(sumSubTotalQuery, [bookingId]);
      const sumSubtotal = sumSubtotalResult[0].sum || 0; 
     
     const BookingUpdate = `update booking_master set bookingValue = ${sumSubtotal} where bookingid = ${bookingId}`;
     const updateVal = [sumSubtotal,bookingId];
     const updatedValueRes = await queryPromise(BookingUpdate, updateVal);
    }
  } catch (error) {
    throw error;
  }
}

module.exports = { bookingValueUpdation };
