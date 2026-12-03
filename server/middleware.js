/**
 * Express middleware functions to check the payload.
 * Each one adds to req.mantra what the next ones need.
 *
 * Created by hce on 16/07/15.
 */

'use strict';

const path = require('path');
const config = require('./config/config.js');
const docker = require('./docker/docker.js');
const languages = require('./languages/index.js');
const util = require('./util.js');
const { logError } = require('./logger.js');

const actions = ['compile', 'run', 'compileandrun'];

// Docker container id
const containerIdPattern = /^[0-9a-f]{64}$/;

const invalidFilesMessage =
  'Request does not contain valid files. Make sure to send an array of files as part of the payload.';

const invalidConfigMessage = 'The provided Codeboard configuration (codeboard.json) violates the JSON format.';

const invalidIdMessage = (mantraId) =>
  `The id ${mantraId} is not valid. Try compiling your project and then execute this request again.`;

/**
 * Sends Docker's status and message, a 500 if Docker can't be reached.
 * @param res
 * @param {string} message what failed
 * @param err
 */
const sendDockerError = (res, message, err) => {
  logError(message, err);
  const reason = err.statusCode ? `Docker API says: ${err.message}` : 'Make sure the Docker daemon is running.';
  res.status(err.statusCode ?? 500).json({ msg: `${message} - ${reason}` });
};

/**
 * Adds req.mantra.
 */
const createMantraReqObject = (req, res, next) => {
  req.mantra = {};
  next();
};

/**
 * Checks the action and stores it trimmed and lowercase in req.mantra.action.
 */
const verifyAction = (req, res, next) => {
  const action = req.body?.action;
  const sanitizedAction = typeof action === 'string' ? action.trim().toLowerCase() : '';

  if (!actions.includes(sanitizedAction)) {
    return res.status(400).json({
      msg:
        'Invalid action. Make sure to provide a valid action as part of the payload. ' +
        `Valid actions are: ${actions.join(' ')}`,
    });
  }
  req.mantra.action = sanitizedAction;
  next();
};

/**
 * Checks the language and stores its properties in req.mantra.language.
 * Assumes: req.body exists
 */
const verifyLanguage = (req, res, next) => {
  const { language } = req.body;
  const properties = typeof language === 'string' ? languages.getLanguage(language) : undefined;

  if (!properties) {
    return res.status(400).json({
      msg:
        'Invalid language. Make sure to provide a valid language as part of the payload. ' +
        `Valid languages are: ${languages.getListOfValidLanguages()}`,
    });
  }
  req.mantra.language = properties;
  next();
};

/**
 * Checks the files of the payload, if there are any, and stores them in req.mantra.files.
 */
const verifyFiles = (req, res, next) => {
  const { files } = req.body;
  if (files === undefined || files === null) return next();

  const isValid =
    Array.isArray(files) &&
    files.every((file) => typeof file?.filename === 'string' && typeof file.content === 'string');
  if (!isValid) return res.status(400).json({ msg: invalidFilesMessage });

  req.mantra.files = files;
  next();
};

/**
 * Stores Root/codeboard.json in req.mantra.codeboardConfig: from the files of the payload or,
 * without files, from the folder of :mantraId.
 */
const verifyConfig = async (req, res, next) => {
  const { files } = req.mantra;
  const { mantraId } = req.params;

  if (files) {
    const configFile = files.find(({ filename }) => filename === 'Root/codeboard.json');
    if (!configFile) {
      return res
        .status(400)
        .json({ msg: 'The provided files are missing the Codeboard configuration file (codeboard.json).' });
    }

    let codeboardConfig;
    try {
      codeboardConfig = JSON.parse(configFile.content);
    } catch {
      return res.status(400).json({ msg: invalidConfigMessage });
    }
    const isObject = typeof codeboardConfig === 'object' && codeboardConfig !== null;
    if (!isObject) return res.status(400).json({ msg: invalidConfigMessage });

    req.mantra.codeboardConfig = codeboardConfig;
    return next();
  }

  if (!mantraId) return res.status(400).json({ msg: invalidFilesMessage });

  const isValid = await util.isValidMantraId(mantraId);
  if (!isValid) return res.status(404).json({ msg: invalidIdMessage(mantraId) });

  try {
    req.mantra.codeboardConfig = await util.readCodeboardConfig(mantraId);
  } catch (err) {
    logError(`Reading codeboard.json of ${mantraId}`, err);
    return res.status(500).json({ msg: 'Can not find codeboard.json stored on disk but need it' });
  }
  next();
};

/**
 * Continues for "run", other actions go to the next route. Dynamic languages compile (and run) the files they get.
 * Assumes: req.mantra.action, req.mantra.language
 */
const verifyActionIsRunElseNR = (req, res, next) => {
  const { action, language, files } = req.mantra;
  const compilesFiles = language.isDynamicLanguage && files;
  if (action === 'run' && !compilesFiles) return next();
  next('route');
};

/**
 * Sends a 400 if the payload has no files.
 */
const requireFiles = (req, res, next) => {
  if (req.mantra.files) return next();
  res.status(400).json({ msg: invalidFilesMessage });
};

/**
 * Checks :mantraId and stores it in req.mantra.mantraId.
 */
const verifyMantraId = async (req, res, next) => {
  const { mantraId } = req.params;
  const isValid = await util.isValidMantraId(mantraId);
  if (!isValid) return res.status(404).json({ msg: invalidIdMessage(mantraId) });

  req.mantra.mantraId = mantraId;
  next();
};

/**
 * Sends a 400 if :containerId isn't a Docker container id.
 */
const verifyContainerId = (req, res, next) => {
  if (containerIdPattern.test(req.params.containerId)) return next();
  res.status(400).json({ msg: 'Invalid container id.' });
};

/**
 * Writes the files into the folder of :mantraId, or of a new mantra id if :mantraId isn't valid.
 * Stores the mantra id in req.mantra.mantraId.
 * Assumes: req.mantra.files
 */
const writeFilesToDisk = async (req, res, next) => {
  const isValid = await util.isValidMantraId(req.params.mantraId);
  const mantraId = isValid ? req.params.mantraId : util.getRandomId();

  try {
    await util.writeFilesToDisk(req.mantra.files, path.join(config.mantraPath, mantraId));
  } catch (err) {
    logError(`Writing the files of ${mantraId}`, err);
    return res.status(500).json({ msg: 'Error while storing your files. Please try again.' });
  }
  req.mantra.mantraId = mantraId;
  next();
};

/**
 * Sets the cookie with the mantra id, if configured.
 * Assumes: req.mantra.mantraId
 */
const setCookie = (req, res, next) => {
  if (config.cookie.setCookie) res.cookie(config.cookie.name, req.mantra.mantraId);
  next();
};

/**
 * Stores the compile command in req.mantra.command; "compileandrun" also runs (dynamic languages run anyway).
 * Assumes: req.mantra.action, req.mantra.language, req.mantra.codeboardConfig, req.mantra.files
 */
const getCmdForCompileAction = (req, res, next) => {
  const { action, language, codeboardConfig, files } = req.mantra;
  const compileCommand = language.getCommandForCompileAction(codeboardConfig, files);
  const alsoRuns = action === 'compileandrun' && !language.isDynamicLanguage;

  req.mantra.command = alsoRuns
    ? `${compileCommand} && ${language.getCommandForRunAction(codeboardConfig)}`
    : compileCommand;
  next();
};

/**
 * Stores the run command in req.mantra.command.
 * Assumes: req.mantra.language, req.mantra.codeboardConfig
 */
const getCmdForRunAction = (req, res, next) => {
  const { language, codeboardConfig } = req.mantra;
  req.mantra.command = language.getCommandForRunAction(codeboardConfig);
  next();
};

/**
 * Creates the container for req.mantra.command and stores its id in req.mantra.containerId.
 * Assumes: req.mantra.language, req.mantra.command, req.mantra.mantraId
 */
const createContainer = async (req, res, next) => {
  const { language, command, mantraId } = req.mantra;
  // streams unless the payload says otherwise
  req.mantra.stream = Boolean(req.body.stream ?? true);

  try {
    req.mantra.containerId = await docker.createContainer(
      language.dockerImage,
      command,
      path.join(config.mantraPath, mantraId),
      req.mantra.stream,
      language.timeoutSettings,
    );
  } catch (err) {
    return sendDockerError(res, 'Error creating new container', err);
  }
  next();
};

const startContainer = async (req, res) => {
  try {
    await docker.startContainer(req.params.containerId);
  } catch (err) {
    return sendDockerError(res, 'Error starting the container', err);
  }
  res.status(200).json({ msg: 'Container started.' });
};

const stopContainer = async (req, res) => {
  try {
    await docker.stopContainer(req.params.containerId);
  } catch (err) {
    return sendDockerError(res, 'Error stopping the container', err);
  }
  res.status(200).json({ msg: 'Container stopped.' });
};

/**
 * With stream: sends the paths to attach to, start and stop the container.
 * Without stream: runs the container with the input lines of the payload and sends its output.
 * Assumes: req.mantra.mantraId, req.mantra.containerId, req.mantra.stream
 */
const handleStreamOption = async (req, res) => {
  const { action, language, mantraId, containerId, stream } = req.mantra;

  if (stream) {
    return res.status(201).json({
      id: mantraId,
      stream: { pathname: `/containers/${containerId}/attach/ws`, search: '?stream=1&stdin=1&stdout=1&stderr=1' },
      start: { pathname: `/${mantraId}/${containerId}/start` },
      stop: { pathname: `/${mantraId}/${containerId}/stop` },
    });
  }

  const inputs = Array.isArray(req.body.input) ? req.body.input : [];
  let output;
  try {
    output = await docker.attachAndRunContainer(containerId, inputs);
  } catch (err) {
    return sendDockerError(res, 'Error while trying to attach and run the container', err);
  }

  const result = { id: mantraId, output, stream: false };
  if (action === 'compile') result.compilationError = language.hasCompilationErrors(output);
  res.status(200).json(result);
};

module.exports = {
  createMantraReqObject,
  verifyAction,
  verifyLanguage,
  verifyFiles,
  verifyConfig,
  verifyActionIsRunElseNR,
  requireFiles,
  verifyMantraId,
  verifyContainerId,
  writeFilesToDisk,
  setCookie,
  getCmdForCompileAction,
  getCmdForRunAction,
  createContainer,
  startContainer,
  stopContainer,
  handleStreamOption,
};
