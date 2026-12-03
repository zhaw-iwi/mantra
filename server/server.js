/**
 * Main server file.
 *
 * Created by hce on 08/07/15.
 */

'use strict';

const http = require('http');
const express = require('express');
const httpProxy = require('http-proxy');
const config = require('./config/config.js');
const routes = require('./routes.js');
const { logError } = require('./logger.js');

const app = express();
// tests and submissions send every file twice
app.use(express.json({ limit: '50mb' }));
routes(app);

const server = http.createServer(app);

// streams of the containers go straight to Docker
const dockerProxy = httpProxy.createProxyServer({ target: `ws://${config.docker.hostIP}:${config.docker.hostPort}` });
dockerProxy.on('error', (err) => logError('Docker proxy', err));

// Only the output streams of containers, never other Docker API paths
const streamPath = /^\/containers\/[0-9a-f]{64}\/attach\/ws$/;

server.on('upgrade', (req, socket, head) => {
  if (!streamPath.test(req.url.split('?')[0])) {
    logError('Rejected WebSocket upgrade', req.url);
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  dockerProxy.ws(req, socket, head);
});

server.listen(config.serverPort, config.listenHost, () => {
  const { address, port } = server.address();
  console.log(`Mantra listening on ${address}:${port} (${config.env})`);
});

module.exports = server;
