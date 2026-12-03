/**
 * Created by hce on 08/07/15.
 *
 * Language properties file projects of type Java-JUnit.
 */

'use strict';

const util = require('../util.js');
const java = require('./java.js');

/**
 * Returns the command to run the project.
 * @param {Object} codeboardConfig
 * @returns {string}
 */
const getCommandForRunAction = (codeboardConfig) =>
  `java -cp ${codeboardConfig.DirectoryForClassFiles} ${codeboardConfig.MainClassForRunning}`;

/**
 * Returns the command to compile the project; javac -d doesn't create the class folder.
 * @param {Object} codeboardConfig
 * @param {{filename: string}[]} files
 * @returns {string}
 */
const getCommandForCompileAction = (codeboardConfig, files) => {
  const { ClassPath, DirectoryForClassFiles } = codeboardConfig;
  const filenames = util.getListOfFilenames(files, '.java');
  return (
    `mkdir -p ${DirectoryForClassFiles};` +
    `javac -cp "${ClassPath}" -d "${DirectoryForClassFiles}" ${filenames} && echo "Compilation successful"`
  );
};

module.exports = {
  name: 'Java-JUnit',

  // dynamic languages (e.g. Python) run when they compile
  isDynamicLanguage: false,

  // docker image for compile and run
  dockerImage: 'cobo/java',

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
  getCommandForCompileAction,
  hasCompilationErrors: java.hasCompilationErrors,
};
