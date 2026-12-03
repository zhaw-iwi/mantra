/**
 * Created by hce on 08/07/15.
 *
 * Language properties file projects of type Python.
 */

'use strict';

/**
 * Returns the command to run the project.
 * @param {Object} codeboardConfig
 * @returns {string}
 */
const getCommandForRunAction = (codeboardConfig) => `python3 ./Root/${codeboardConfig.MainFileForRunning}`;

module.exports = {
  name: 'Python',

  // dynamic languages (e.g. Python) run when they compile
  isDynamicLanguage: true,

  // docker image for compile and run
  dockerImage: 'cobo/python',

  // timeouts (seconds) of the containers
  timeoutSettings: {
    // CPU time
    cpu: 12,
    // session with stream (user input)
    session: 900,
    // session without stream
    sessionNoStream: 20,
  },

  getCommandForRunAction,
  // compiling runs the project
  getCommandForCompileAction: getCommandForRunAction,
  // errors show up when the program runs
  hasCompilationErrors: () => false,
};
