/**
 * Created by hce on 05/08/15.
 *
 * Calls the Docker Remote API.
 */

'use strict';

const config = require('../config/config.js');

const dockerHost = `${config.docker.hostIP}:${config.docker.hostPort}`;

// without output for this long, the next input line is sent (ms)
const inputDelay = 1000;

/**
 * Sends a request to the Docker API.
 * @param {string} path e.g. /containers/create
 * @param {RequestInit} options
 * @returns {Promise<Response>} rejects with Docker's statusCode and message if Docker answers with an error
 */
const dockerRequest = async (path, options) => {
  const res = await fetch(`http://${dockerHost}${path}`, options);
  // 304: already started or stopped
  if (res.ok || res.status === 304) return res;

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const error = new Error(isJson ? (await res.json()).message : await res.text());
  error.statusCode = res.status;
  throw error;
};

/**
 * Creates a container that runs the command with the limits of cobo-exec.sh.
 * @param {string} image e.g. cobo/java
 * @param {string} command
 * @param {string} workingDir the project folder, mounted into the container
 * @param {boolean} isStream true if the output is streamed through WebSocket (longer session timeout)
 * @param {{cpu: number, session: number, sessionNoStream: number}} timeoutSettings seconds
 * @returns {Promise<string>} the container id
 */
const createContainer = async (image, command, workingDir, isStream, timeoutSettings) => {
  const sessionTimeout = isStream ? timeoutSettings.session : timeoutSettings.sessionNoStream;
  // a quote in the command must not end the argument, otherwise the limits of cobo-exec.sh are bypassed
  const quotedCommand = `'${command.replaceAll("'", "'\\''")}'`;

  const res = await dockerRequest('/containers/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      Hostname: 'mantra',
      User: config.docker.user,
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      // exit, otherwise sh keeps running
      Cmd: [
        'sh',
        '-c',
        `bash /home/mantra/cobo-exec.sh ${quotedCommand} ${timeoutSettings.cpu} ${sessionTimeout}; exit`,
      ],
      Image: image,
      WorkingDir: workingDir,
      OpenStdin: true,
      Tty: true,
      NetworkDisabled: true,
      HostConfig: {
        Binds: [`${workingDir}:${workingDir}`, `${config.librariesHostSource}:${config.librariesContainerDest}:ro`],
        Memory: config.docker.memoryLimit,
        MemorySwap: config.docker.memoryLimit,
        PidsLimit: config.docker.pidsLimit,
        Ulimits: [{ Name: 'nproc', Soft: config.docker.ulimitNProcSoft, Hard: config.docker.ulimitNProcHard }],
      },
    }),
  });
  const { Id } = await res.json();
  return Id;
};

/**
 * Starts a container; a running container is fine.
 * @param {string} containerId
 * @returns {Promise<void>}
 */
const startContainer = async (containerId) => {
  await dockerRequest(`/containers/${containerId}/start`, { method: 'POST' });
};

/**
 * Stops a container; kills it after 1 second (Docker's default is 10). A stopped container is fine.
 * @param {string} containerId
 * @returns {Promise<void>}
 */
const stopContainer = async (containerId) => {
  await dockerRequest(`/containers/${containerId}/stop?t=1`, { method: 'POST' });
};

/**
 * Attaches to a container through WebSocket, starts it and collects its output until it ends.
 * Each time the output pauses, the next input line is sent.
 * @param {string} containerId
 * @param {string[]} inputs input lines
 * @returns {Promise<string>} the output; rejects if attaching or starting fails
 */
const attachAndRunContainer = (containerId, inputs = []) =>
  new Promise((resolve, reject) => {
    // Docker refuses WebSocket requests without Origin
    const socket = new WebSocket(
      `ws://${dockerHost}/containers/${containerId}/attach/ws?logs=0&stream=1&stdout=1&stdin=1&stderr=1`,
      { headers: { Origin: `http://${dockerHost}` } },
    );
    socket.binaryType = 'arraybuffer';
    const decoder = new TextDecoder();
    let output = '';
    let isAttached = false;
    let timer;
    let inputIndex = 0;

    const sendInput = () => {
      if (socket.readyState !== WebSocket.OPEN) return;
      socket.send(`${inputs[inputIndex] ?? ''}\n`);
      inputIndex++;
    };

    socket.onopen = async () => {
      isAttached = true;
      try {
        await startContainer(containerId);
      } catch (err) {
        reject(err);
        socket.close();
      }
    };

    socket.onmessage = ({ data }) => {
      clearTimeout(timer);
      timer = setTimeout(sendInput, inputDelay);
      output += typeof data === 'string' ? data : decoder.decode(data, { stream: true });
    };

    // Docker closes the socket when the container ends; an error is followed by close
    socket.onclose = () => {
      clearTimeout(timer);
      if (isAttached) resolve(output + decoder.decode());
      else reject(new Error(`Could not attach to container ${containerId}`));
    };
  });

module.exports = {
  createContainer,
  startContainer,
  stopContainer,
  attachAndRunContainer,
};
