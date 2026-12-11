const moment = require("moment");

function getNextDayDate(
  startDate,
  endDate,
  days,
  serviceId,
  serviceName,
  rate,
  numOfDogs,
  subTotal,
  pickup,
  dropOff,
  dogsid,
  bookingId,
  userId,
  createdOn
) {

  const daysOfWeek = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const occurrences = [];

  const currentDate = new Date(startDate);
  const endDateTime = new Date(endDate);

 
  while (currentDate <= endDateTime) {
    const currentDay = daysOfWeek[currentDate.getDay()];
    const matchingDay = days == currentDay;
    // const matchingDay = days.find((dayObj) => dayObj.day == currentDay);
    if (matchingDay) {
      occurrences.push({
        bookingDate: currentDate.toISOString().slice(0, 10), // Format to YYYY-MM-DD
        bookingDay: currentDay,
        serviceId: serviceId,
        serviceName,
        rate,
        numOfDogs,
        subTotal,
        pickup,
        dropOff,
        dogsid,
        bookingId,
        userId,
        createdOn,
      });
      
    }

    currentDate.setDate(currentDate.getDate() + 1);
  
  }
  return [...occurrences];
}

const formatDate = (dateString) => {
  const newDate = dateString?.toString();

  const [day, month, year] = newDate?.split("-");
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

const createBookingHelper = (
  type,
  bookingDetails,
  bookingId,
  id,
  unixTimestamp
) => {
  let bookingModifer;
  if (type === "Normals") {
    // const bookingDays = bookingDetails?.map((item) => {
    //   return { day: item.bookingDay, serviceId: item?.serviceId };
    // });
    // const bookingDates = getNextDayDate(bookingDays);
    // console.log("bookingDetails....", bookingDetails);
    bookingModifer = bookingDetails?.map((item) => {
 
      const updatedDate = `${item.bookingDate.split('-')[2]}-${item.bookingDate.split('-')[1]}-${item.bookingDate.split('-')[0]}`
      const bookingEndDate = new Date(updatedDate);
    
      bookingEndDate.setMonth(bookingEndDate.getMonth() + 6);

      const bookingDates = getNextDayDate(
        updatedDate,
        bookingEndDate,
        item?.bookingDay,
        item?.serviceId,
        item?.serviceName,
        item?.rate,
        item?.numOfDogs,
        item?.subTotal,
        item?.pickup,
        item?.dropOff,
        item?.dogsid?.join(","),
        bookingId,
        id,
        unixTimestamp
      );
     
      return bookingDates;
    });
    return bookingModifer;
  } else {
    bookingModifer = bookingDetails?.map((item) => {
      // const bookingEndDate = new Date(item?.bookingDate);
      return {
        ...item,
        bookingDate: formatDate(item.bookingDate),
      };
    });
    return bookingModifer;
  }
};

module.exports = { createBookingHelper };
