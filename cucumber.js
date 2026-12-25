require('dotenv').config();

const allureFormat = process.env.USE_ALLURE === 'true' ? 'allure-cucumberjs/reporter' : null;

const defaultFormats = [
  'json:reports/cucumber-report.json',
  'html:reports/report.html',
  'summary',
  'progress-bar',
  allureFormat,
  'pretty',
].filter(Boolean);

module.exports = {
  default: {
    requireModule: ['ts-node/register/transpile-only'],
    require: ['src/support/**/*.ts', 'src/steps/**/*.ts'],
    format: defaultFormats,
    formatOptions: { snippetInterface: 'async-await' },
  },
  websample: {
    requireModule: ['ts-node/register/transpile-only'],
    require: ['src/support/**/*.ts', 'src/steps/**/*.ts'],
    paths: ['features/sample'],
    tags: '@websample',
    format: ['progress', 'json:reports/cucumber-report.json'],
    formatOptions: { snippetInterface: 'async-await' },
  },
   desktopsample: {
    requireModule: ['ts-node/register/transpile-only'],
    require: ['src/support/**/*.ts', 'src/steps/**/*.ts'],
    paths: ['features/sample'],
    tags: '@desktopsample',
    format: ['progress', 'json:reports/cucumber-report.json'],
    formatOptions: { snippetInterface: 'async-await' },
  },
  example: {
    requireModule: ['ts-node/register/transpile-only'],
    require: ['src/support/**/*.ts', 'src/steps/**/*.ts'],
    paths: ['features/'],
    tags: '@regression',
    format: ['progress', 'json:reports/cucumber-report.json'],
    formatOptions: { snippetInterface: 'async-await' },
  }
};
