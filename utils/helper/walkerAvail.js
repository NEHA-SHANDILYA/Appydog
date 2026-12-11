const checkWalkerBooking = (req, res) => {
    const { id, date, serviceId } = req.body;
    const dates = date.map((date) => `'${date}'`).join(",");
    const query = `
      SELECT users.id, booking_details.bookingDate
      FROM booking_details
      INNER JOIN owner_walker_mapping ON owner_walker_mapping.bookingId = booking_details.bookingId
      INNER JOIN users ON users.id = owner_walker_mapping.walkerId
      WHERE users.userType = 'dog-walker' AND users.id IN (${id}) AND booking_details.bookingDate IN (${dates}) and  booking_details.serviceId in (${serviceId})
    `;
    connection.query(query, (error, results) => {
      if (error) {
        console.error(error);
        return res.status(500).json({ error: "Internal Server Error" });
      }
  
      if (results && results.length > 0) {
        return res.json({
          message: "Walker is booked for that date",
          status: false,
        });
      } else {
        return res.json({ message: "Walker is free on that day", status: true });
      }
    });
  };
  
  