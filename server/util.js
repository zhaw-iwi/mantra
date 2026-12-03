/**
 * Created by hce on 08/07/15.
 *
 * Utility functions for Mantra.
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const config = require('./config/config.js');

/**
 * Returns a new mantra id: the server name and 32 random hex characters.
 * @returns {string}
 */
const getRandomId = () => config.serverName + crypto.randomBytes(16).toString('hex');

/**
 * A mantra id is valid if its folder exists and is not older than the maximum life time.
 * @param {string} mantraId
 * @returns {Promise<boolean>}
 */
const isValidMantraId = async (mantraId) => {
  // no '.', '..' or paths
  const isWellFormed = typeof mantraId === 'string' && /^[\w-]+$/.test(mantraId);
  if (!isWellFormed) return false;

  try {
    const stats = await fs.stat(path.join(config.mantraPath, mantraId));
    const ageInSeconds = Math.abs(Date.now() - stats.mtimeMs) / 1000;
    return ageInSeconds <= config.maxLifeTimeForMantraId;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
};

/**
 * Returns the names of the files with the extension, each prefixed with "./", separated by spaces.
 * @param {{filename: string}[]} files
 * @param {string} extension e.g. ".java"
 * @returns {string}
 */
const getListOfFilenames = (files, extension) =>
  files
    .filter(({ filename }) => filename.endsWith(extension))
    .map(({ filename }) => `./${filename}`)
    .join(' ');

/**
 * Returns the container paths of the libraries with the extension, separated by ":".
 * @param {string[]} libraries names of the libraries (ExternalLibraries of codeboard.json)
 * @param {string} extension e.g. ".jar"
 * @returns {string}
 */
const getListOfExternalLibraries = (libraries, extension) =>
  libraries
    .filter((name) => typeof name === 'string' && name.endsWith(extension))
    .map((name) => path.posix.join(config.librariesContainerDest, name))
    .join(':');

/**
 * Reads Root/codeboard.json of a mantra id.
 * @param {string} mantraId a valid mantra id
 * @returns {Promise<Object>}
 */
const readCodeboardConfig = async (mantraId) => {
  const configPath = path.join(config.mantraPath, mantraId, 'Root', 'codeboard.json');
  return JSON.parse(await fs.readFile(configPath, 'utf8'));
};

/**
 * Writes the files into the folder; creates missing folders.
 * @param {{filename: string, content: string}[]} files
 * @param {string} folder
 * @returns {Promise<void>} rejects if a file would end up outside the folder
 */
const writeFilesToDisk = async (files, folder) => {
  await fs.mkdir(folder, { recursive: true });
  const realFolder = await fs.realpath(folder);

  for (const { filename, content } of files) {
    const filePath = path.join(folder, filename);
    const isOutside = path.relative(folder, filePath).split(path.sep)[0] === '..';
    if (isOutside) throw new Error(`Invalid filename: ${filename}`);

    // the folder is writable from inside the container, so it may contain symlinks
    const fileFolder = path.dirname(filePath);
    await fs.mkdir(fileFolder, { recursive: true });
    const realFileFolder = await fs.realpath(fileFolder);
    const isInside = realFileFolder === realFolder || realFileFolder.startsWith(realFolder + path.sep);
    if (!isInside) throw new Error(`Folder outside the project folder: ${filename}`);

    // replace a symlinked file instead of writing through it
    await fs.rm(filePath, { force: true });
    await fs.writeFile(filePath, content, { flag: 'wx' });
  }
};

module.exports = {
  getRandomId,
  isValidMantraId,
  getListOfFilenames,
  getListOfExternalLibraries,
  readCodeboardConfig,
  writeFilesToDisk,
};
