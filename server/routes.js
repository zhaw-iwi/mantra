/**
 * The routes mantra can handle.
 * Each route runs a sequence of middleware functions which perform checks and build up req.mantra,
 * so their order matters.
 *
 * Created by hce on 08/07/15.
 */

'use strict';

const mw = require('./middleware.js');
const { logError } = require('./logger.js');

module.exports = (app) => {
  const checks = [mw.createMantraReqObject, mw.verifyAction, mw.verifyLanguage, mw.verifyFiles, mw.verifyConfig];
  const compile = [
    mw.requireFiles,
    mw.writeFilesToDisk,
    mw.setCookie,
    mw.getCmdForCompileAction,
    mw.createContainer,
    mw.handleStreamOption,
  ];
  const run = [mw.verifyMantraId, mw.setCookie, mw.getCmdForRunAction, mw.createContainer, mw.handleStreamOption];

  // without mantra id every action compiles
  app.post('/', ...checks, ...compile);
  // "run" runs the files of the mantra id, the other actions continue with the next route
  app.post('/:mantraId', ...checks, mw.verifyActionIsRunElseNR, ...run);
  app.post('/:mantraId', ...compile);

  app.post(
    '/:mantraId/:containerId/start',
    mw.createMantraReqObject,
    mw.verifyMantraId,
    mw.verifyContainerId,
    mw.startContainer,
  );
  app.post('/:mantraId/:containerId/stop', mw.verifyContainerId, mw.stopContainer);

  app.use((req, res) => res.status(404).json({ msg: 'Requested resource does not exist.' }));

  // JSON instead of Express's HTML error page
  app.use((err, req, res, next) => {
    logError(`${req.method} ${req.path}`, err);
    res.status(err.status ?? 500).json({ msg: err.expose ? err.message : 'Internal server error.' });
  });
};
