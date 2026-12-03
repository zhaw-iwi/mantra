'use strict';

const fs = require('fs');
const path = require('path');

// mantra/.env
const envFile = path.join(__dirname, '../../.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

process.env.NODE_ENV ||= 'development';

module.exports = {
  env: process.env.NODE_ENV,

  // port and address Mantra listens on
  serverPort: Number(process.env.PORT || 9090),
  listenHost: process.env.LISTEN_HOST || '127.0.0.1',

  // prefix of the mantra ids, unique per Mantra instance on the same machine (e.g. m0, m1)
  serverName: process.env.SERVER_NAME || 'm0',

  // project folders, mounted into the containers
  mantraPath: process.env.MANTRA_PATH || '/tmp/projects',

  // maximum life time of a mantra id (seconds)
  maxLifeTimeForMantraId: 1800,

  // external libraries (jar files), mounted read-only into the containers
  librariesHostSource: process.env.LIBRARIES_HOST_SOURCE || path.join(__dirname, '../libraries'),
  librariesContainerDest: process.env.LIBRARIES_CONTAINER_DEST || '/home/mantra/libraries',

  // Docker Remote API and the limits of each container
  docker: {
    hostIP: process.env.DOCKER_API_HOST || '127.0.0.1',
    hostPort: Number(process.env.DOCKER_API_PORT || 4243),
    // user inside the container; root only for local development
    user: process.env.DOCKER_USER || 'mantra',
    // nproc limit, shared by all containers of the same user
    ulimitNProcSoft: Number(process.env.DOCKER_NPROC_SOFT || 1024),
    ulimitNProcHard: Number(process.env.DOCKER_NPROC_HARD || 1536),
    // memory in bytes, without swap
    memoryLimit: Number(process.env.DOCKER_MEMORY_LIMIT || 512 * 1024 * 1024),
    pidsLimit: Number(process.env.DOCKER_PIDS_LIMIT || 256),
  },

  // cookie with the mantra id in every response
  cookie: {
    setCookie: process.env.COOKIE_SET !== 'false',
    name: process.env.COOKIE_NAME || 'CoboMantraId',
  },
};
