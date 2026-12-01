const path = require('path');

function getDataDirectory() {
  return process.env.VERCEL
    ? path.join('/tmp', 'clario-data')
    : path.join(__dirname, '../data');
}

module.exports = { getDataDirectory };
