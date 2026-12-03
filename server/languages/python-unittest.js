/**
 * Created by hce on 08/07/15.
 *
 * Language properties file projects of type Python-UnitTest.
 */

'use strict';

const python = require('./python.js');

/**
 * Returns the command to run the project; MainFileForRunning includes ./Root.
 * @param {Object} codeboardConfig
 * @returns {string}
 */
const getCommandForRunAction = (codeboardConfig) => `python3 ${codeboardConfig.MainFileForRunning}`;

module.exports = {
  ...python,

  name: 'Python-UnitTest',

  getCommandForRunAction,
  // compiling runs the project
  getCommandForCompileAction: getCommandForRunAction,
};
