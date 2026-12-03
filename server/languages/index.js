/**
 * Created by hce on 08/07/15.
 *
 * The languages Mantra supports.
 */

'use strict';

const languages = [
  require('./java.js'),
  require('./java-junit.js'),
  require('./python.js'),
  require('./python-unittest.js'),
];

/**
 * Returns the language with this name; case and surrounding spaces are ignored.
 * @param {string} name
 * @returns {Object|undefined} the language properties
 */
const getLanguage = (name) => languages.find((language) => language.name.toLowerCase() === name.trim().toLowerCase());

/**
 * Returns the names of all languages, separated by spaces.
 * @returns {string}
 */
const getListOfValidLanguages = () => languages.map(({ name }) => name).join(' ');

module.exports = {
  getLanguage,
  getListOfValidLanguages,
};
