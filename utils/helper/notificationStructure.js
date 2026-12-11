const { notificationHelper } = require("./notification");
const { queryPromise } = require("./queryExec");

const notificationLog = async (data, type) => {
  try {
    const ownerId = data?.map((item) => item.ownerId);
    const walkerId = data?.map((item) => item.walkerId);
    const bookingId = data?.map((item) => item.bookingId);

    const dogIdQuery = ` select dogsid FROM booking_details where userId in (?) and uniqueId in (?);`;
    const DogArrayValues = [ownerId, bookingId];
    const DogsArray = await queryPromise(dogIdQuery, DogArrayValues);
    const dogIds = DogsArray?.map((item) => item?.dogsid?.split(","))[0]?.map(
      (item) => parseInt(item)
    );

    const DogDetails = `SELECT dogs.id,dogs.dogName,dogOwnerId,booking_details.serviceName,owner_walker_mapping.walkerId FROM dogs 
    inner join booking_details on booking_details.userId = dogs.dogOwnerId
    inner join owner_walker_mapping on owner_walker_mapping.bookingId = booking_details.bookingId
    where dogs.id in (?) group by  dogs.id;`;
    const DogValue = [dogIds];
    const Dogs = await queryPromise(DogDetails, DogValue);

    const ownerDetails = `select * from users where id in (?)`;
    const OwnerValue = [ownerId];
    const owners = await queryPromise(ownerDetails, OwnerValue);

    const walkerDetails = `select * from users where id in (?)`;
    const walkerValue = [walkerId];
    const walkers = await queryPromise(walkerDetails, walkerValue);
    const newPayload = data?.map((item) => {
      const findWalker = walkers?.find(
        (walker) => walker?.id == item?.walkerId
      );
      const findOwner = owners?.find((owner) => owner?.id == item?.ownerId);
      const findDog = Dogs?.filter(
        (dog) =>
          dog?.dogOwnerId == item?.ownerId && dog?.walkerId == item?.walkerId
      );
      const dogNames = findDog?.map((item) => item?.dogName);
      const serviceName = findDog?.map((item) => item?.serviceName);
      if (findWalker && findOwner) {
        return {
          ...item,
          dogName: findDog && dogNames,
          serviceName: findDog && findDog[0]?.serviceName,
          walkerToken: findWalker.deviceToken,
          walkerName: findWalker.name,
          ownerToken: findOwner.deviceToken,
          ownerName: findOwner.name,
        };
      }
    });
    newPayload?.map(async (item) => {
      const ownerPayload = {
        title:
          type === "accept"
            ? "Booking Confirmation"
            : type === "cancel"
            ? "Booking Cancelled"
            : type === "reassign"
            ? "Booking Modified"
            : type === "Declined"
            ? "Booking Declined"
            : type === "Completed"
            ? "Booking Completed"
            : "",

        body:
          type === "accept"
            ? `Your booking has been confirmed by ${item?.walkerName} for the following dates below: ${item?.date} `
            : type === "cancel"
            ? `Your booking has been Cancelled by Admin for  ${item?.date}`
            : type === "reassign"
            ? `You have successfully edited your booking with ${item?.walkerName} for ${item?.date}`
            : type === "Declined"
            ? `Your order on ${item?.date} has been declined by Appydog admin`
            : type === "Completed"
            ? `${item?.walkerName} has just completed your ${
                item?.serviceName
              } service with ${
                Array.isArray(item?.dogName)
                  ? item?.dogName?.join(",")
                  : item?.dogName
              } today`
            : "",
        image: "",
        sound: "",
        mutable_content: "",
      };
      const walkerPayload = {
        title:
          type === "accept"
            ? "Booking Accepted"
            : type === "cancel"
            ? "Booking Cancelled"
            : type === "reassign"
            ? "Booking Modified"
            : type === "Completed"
            ? "Booking Completed"
            : type === "AssignToAdmin"
            ? "Booking has been assigned to Admin"
            : "",
        body:
          type === "accept"
            ? `You have accepted this booking from ${item?.ownerName} on ${item?.date} `
            : type === "cancel"
            ? `Your booking has been Cancelled by ${item?.ownerName} for ${item?.date}`
            : type === "reassign"
            ? `'Your booking has been modified by ${item?.ownerName} for ${item?.date}`
            : type === "Completed"
            ? `Your booking for ${item?.ownerName} for ${item?.serviceName} service on ${item?.date}, successfully Completed`
            : type === "AssignToAdmin"
            ? "You have successfully re-assigned the booking to the admin. "
            : "",
        image: "",
        sound: "",
        mutable_content: "",
      };
      if (type === "AssignToAdmin") {
        await notificationHelper(
          walkerPayload,
          [item?.walkerToken],
          item?.ownerId,
          item?.walkerId,
          item?.bookingId,
          "walker"
        );
      } else if (type === "Declined") {
        await notificationHelper(
          ownerPayload,
          [item?.ownerToken],
          item?.ownerId,
          item?.walkerId,
          item?.bookingId,
          "owner"
        );
      } else {
        await notificationHelper(
          walkerPayload,
          [item?.walkerToken],
          item?.ownerId,
          item?.walkerId,
          item?.bookingId,
          "walker"
        );
        await notificationHelper(
          ownerPayload,
          [item?.ownerToken],
          item?.ownerId,
          item?.walkerId,
          item?.bookingId,
          "owner"
        );
      }
    });
    return newPayload;
  } catch (error) {
    console.log(error?.message);
  }
};

module.exports = {
  notificationLog,
};
