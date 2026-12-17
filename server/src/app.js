'use strict';

const express = require('express');
const cors = require('cors');
const config = require('./config');
const tasksRouter = require('./routes/tasks');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');

// Serve the vanilla HTML/CSS/JS frontend.
app.use(express.static(config.clientDir));

// CORS is only enabled for explicitly configured origins.
if (config.corsOrigins.length > 0) {
  app.use(cors({ origin: config.corsOrigins }));
}

app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/tasks', tasksRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
