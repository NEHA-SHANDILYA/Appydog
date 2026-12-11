const TransportStreamOptions = require("winston-transport");
const AWS = require("aws-sdk");

class S3Transport extends TransportStreamOptions {
  constructor(opts) {
    super(opts);
    this.s3 = new AWS.S3(opts.awsConfig);
    this.bucket = opts.bucket;
    this.fileKey = opts.fileKey;
    this.currentDate = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    this.logBuffer = [];
  }

  log(info, callback) {
    const newDate = new Date().toISOString().split("T")[0];
    if (newDate !== this.currentDate) {
      this.currentDate = newDate;
      this.fileKey = `logs/api-hits-${this.currentDate}.json`;
      this.logBuffer = [];
    }

    this.logBuffer.push(info);

    this.appendToS3();

    callback();
  }

  appendToS3() {
    const logData =
      this.logBuffer.map((info) => JSON.stringify(info)).join("\n") + "\n";

    this.s3.getObject(
      { Bucket: this.bucket, Key: this.fileKey },
      (err, data) => {
        let existingData = "";
        if (!err && data.Body) {
          existingData = data.Body.toString();
        }

        const updatedData = existingData + logData;

        const params = {
          Bucket: this.bucket,
          Key: this.fileKey,
          Body: updatedData,
          ContentType: "application/json",
        };

        this.s3.upload(params, (err, data) => {
          if (err) {
          }
        });

        this.logBuffer = [];
      }
    );
  }

  close() {
    if (this.logBuffer.length > 0) {
      this.appendToS3();
    }
  }
}

module.exports = S3Transport;
