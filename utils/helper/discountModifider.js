const { queryPromise } = require("./queryExec");

const discountCalculator = async (data, ids) => {
  const bookingQuery = `SELECT rate,numOfDogs,uniqueId,bookingId FROM booking_details where uniqueId in (?);`;
  const bookingIds = [ids.split(",")];
  const bookingDetails = await queryPromise(bookingQuery, bookingIds);
  let modifiedData;
  if (Array.isArray(data)) {
    modifiedData = data?.map((item) => {
      const matchedBooking = bookingDetails?.find(
        (booking) => booking?.uniqueId == item?.bookingId
      );

      if (matchedBooking) {
        return {
          ...item,
          uniqueId: matchedBooking?.uniqueId,
          rate: matchedBooking?.rate,
          dogs: matchedBooking?.numOfDogs,
          bookingId: matchedBooking?.bookingId,
        };
      }
    });
  } else {
    modifiedData = bookingDetails?.map((item) => {
      return {
        ...data,
        uniqueId: item?.uniqueId,
        rate: item?.rate,
        dogs: item?.numOfDogs,
        bookingId: item?.bookingId,
      };
    });
  }

  const modifiedSubtotal = modifiedData.map((item) => {
    let subTotal;
    if (item?.discount_type == "£") {
      subTotal =
        (parseInt(item?.rate) - parseInt(item?.discount)) *
        parseInt(item?.dogs);
    } else if (item?.discount_type === "%") {
      subTotal =
        (item?.rate - (item?.rate * parseInt(item?.discount)) / 100) *
        item?.dogs;
    }
    return { ...item, Subtotal: subTotal };
  });
  return modifiedSubtotal;
};

const subTotalCalculator = async (updatedData) => {
  const bookingId = updatedData?.map((item) => item.bookingId);
  const updatedBookingQuery = `SELECT bookingId,subTotal FROM booking_details where bookingId in (?);`;
  const updatedBookingValues = [bookingId];
  const updatedBookingResults = await queryPromise(
    updatedBookingQuery,
    updatedBookingValues
  );

  const idTotals = updatedBookingResults.reduce(
    (accumulator, { bookingId, subTotal }) => {
      accumulator[bookingId] = (accumulator[bookingId] || 0) + subTotal;
      return accumulator;
    },
    {}
  );

  const result = Object.entries(idTotals).map(([id, total]) => ({
    bookingId: parseInt(id),
    subTotal: total,
  }));

  if (result?.length > 0) {
    const multiBooking = result?.map(async (item) => {
      const bookingMasterUpdateQuery = `UPDATE booking_master SET bookingValue = ? where bookingId = ?`;
      const masterValues = [
        parseFloat(item?.subTotal?.toFixed(2)),
        item?.bookingId,
      ];
      const res = await queryPromise(bookingMasterUpdateQuery, masterValues);
      return res;
    });
    const details = await Promise.all(multiBooking);
    const results = details.every((item) => item?.affectedRows > 0);
    return results;
  } else {
    return [];
  }
};

module.exports = { discountCalculator, subTotalCalculator };
