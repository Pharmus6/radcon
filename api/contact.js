'use strict';

// Vercel serverless function: POST /api/contact
// All logic lives in lib/contact-handler.js so it can be tested without Vercel.
const { createHandler } = require('../lib/contact-handler');

module.exports = createHandler();
