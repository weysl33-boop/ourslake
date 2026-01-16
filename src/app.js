const express = require('express');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const { swaggerSpec } = require('./swagger');
const routes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Serve landing page at root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});

// Serve privacy policy without .html extension
app.get('/privacy-policy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/privacy-policy.html'));
});

// Serve terms of usage without .html extension
app.get('/terms-of-usage', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/terms-of-usage.html'));
});

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api', routes);

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve admin panel static files
app.use('/admin', express.static(path.join(__dirname, 'public/admin')));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

