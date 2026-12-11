
const winston = require("winston");
const { createLogger, format } = winston;
const { combine, json } = format;
const S3Transport = require("../custom-s3-transport");
const AWS = require("aws-sdk");
const dotenv = require("dotenv");
dotenv.config();

AWS.config.update({
  accessKeyId: process.env.BUCKET_KEY,
  secretAccessKey: process.env.BUCKET_SECRET_ACCESS_KEY,
  region: process.env.BUCKET_REGION,
});

const getISTTimestamp = () => {
  const now = new Date();
  const utcOffset = now.getTime() + now.getTimezoneOffset() * 60000;
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(utcOffset + istOffset)
    .toISOString()
    .replace("T", " ")
    .split(".")[0];
};

const s3Transport = new S3Transport({
  awsConfig: {
    accessKeyId: process.env.BUCKET_KEY,
    secretAccessKey: process.env.BUCKET_SECRET_ACCESS_KEY,
    region: process.env.BUCKET_REGION,
  },
  bucket: process.env.S3_BUCKET,
  fileKey: `logs/api-hits-${new Date().toISOString().split("T")[0]}.json`,
});

const logger = createLogger({
  format: combine(json()),
  transports: [s3Transport],
});

const logApiHits = (req, res, next) => {
  const { method, url, body } = req;

  const start = Date.now();

  const beforeLogMessage = {
    timestamp: getISTTimestamp(), // Use IST timestamp
    message: `Incoming ${method} request to ${url}`,
  };

  logger.info(beforeLogMessage);

  res.on("finish", () => {
    const duration = Date.now() - start;
    const logMessage = {
      timestamp: getISTTimestamp(), // Use IST timestamp
      method,
      url,
      body,
      response: res.statusCode,
      duration: `${duration}ms`,
    };

    logger.info(logMessage);
  });

  next();
};

const shutdown = () => {
  s3Transport.close();
  process.exit();
};

process.on("exit", shutdown);
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

module.exports = {
  logger,
  logApiHits,
};
