/**
 * Logs an error with what failed
 * @param message what failed
 * @param err the error or the reason
 */
const logError = (message, err) => console.error(`${new Date().toISOString()} ${message}:`, err);

module.exports = {
  logError,
};
