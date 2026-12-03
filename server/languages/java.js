/**
 * Created by hce on 08/07/15.
 *
 * Language properties file projects of type Java.
 */

'use strict';

const util = require('../util.js');

const filenameExtension = '.java';
const externalLibraryExtension = '.jar';

// jar files of codeboard.json's ExternalLibraries, separated by ":"
const getLibraries = (codeboardConfig) =>
  Array.isArray(codeboardConfig.ExternalLibraries)
    ? util.getListOfExternalLibraries(codeboardConfig.ExternalLibraries, externalLibraryExtension)
    : '';

/**
 * Returns the command to run the project.
 * @param {Object} codeboardConfig
 * @returns {string}
 */
const getCommandForRunAction = (codeboardConfig) => {
  const libraries = getLibraries(codeboardConfig);
  if (libraries) return `java -cp "./Root:${libraries}" ${codeboardConfig.MainClassForRunning}`;
  return `java -cp ./Root ${codeboardConfig.MainClassForRunning}`;
};

/**
 * Returns the command to compile the project.
 * @param {Object} codeboardConfig
 * @param {{filename: string}[]} files
 * @returns {string}
 */
const getCommandForCompileAction = (codeboardConfig, files) => {
  const filenames = util.getListOfFilenames(files, filenameExtension);
  const libraries = getLibraries(codeboardConfig);
  if (libraries) return `javac -cp "${libraries}" ${filenames} && echo "Compilation successful"`;
  return `javac ${filenames} && echo "Compilation successful"`;
};

/**
 * Returns true if the compiler output shows errors.
 * @param {string} compilerOutput
 * @returns {boolean}
 */
const hasCompilationErrors = (compilerOutput) => {
  const isSuccess =
    compilerOutput === '' || compilerOutput === '\n' || compilerOutput.includes('Compilation successful');
  return !isSuccess;
};

module.exports = {
  name: 'Java',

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
    sessionNoStream: 30,
  },

  getCommandForRunAction,
  getCommandForCompileAction,
  hasCompilationErrors,
};
