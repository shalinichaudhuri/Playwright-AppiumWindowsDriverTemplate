//import { updateExecutionKey, importJSONResultsToJiraXray as xrayExport } from './src/support/common-utils'
//import { generate } from "cucumber-html-reporter";
//const uiCommon = require('./src/support/common-utils');
//const xrayUtils = require('./xrayUpdate.cjs');
const reporter = require('cucumber-html-reporter');
const fs = require('fs');

var date = new Date();
var currentDate =
  date.getDate() +
  '_' +
  (date.getMonth() + 1) +
  '_' +
  date.getFullYear() +
  '_' +
  date.getHours() +
  '_' +
  date.getMinutes() +
  '_' +
  date.getSeconds() +
  '_' +
  date.getMilliseconds();

var profile = process.env.CUCUMBER_PROFILE || process.argv[2] || 'default';
var browser = process.argv[3] || process.env.DEFAULT || 'chrome';

var options = {
  brandTitle: 'TaHub Automation Report [' + profile.toUpperCase() + ']',
  theme: 'bootstrap',
  jsonFile: 'reports/cucumber-report.json',
  output: 'reports/cucumber_report_' + currentDate + '_.html',
  reportSuiteAsScenarios: true,
  scenarioTimestamp: true,
  launchReport: false,
  failedSummaryReport: true,
  metadata: {
    'Browser': browser.charAt(0).toUpperCase() + browser.slice(1),
    'Platform': 'Windows',
    'Profile': profile.toUpperCase(),
  },
};

reporter.generate(options);

// ============================================
// NEW CODE: Calculate Pass % and Set Status
// ============================================

function calculateResults() {
  const reportPath = 'reports/cucumber-report.json';
  const resultsPath = 'reports/test-results.json';

  if (!fs.existsSync(reportPath)) {
    console.error('cucumber-report.json not found!');
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

  // Read threshold from environment variable (set by GitHub Actions)
  // Falls back to 80 if not set (for local testing)
  const PASS_THRESHOLD = process.env.PASS_THRESHOLD
    ? parseInt(process.env.PASS_THRESHOLD)
    : 80;

  console.log('Pass Threshold:', PASS_THRESHOLD + '%',
    process.env.PASS_THRESHOLD ? '(from workflow)' : '(default)');

  let totalScenarios = 0;
  let passedScenarios = 0;
  let failedScenarios = [];

  report.forEach(feature => {
    feature.elements.forEach(scenario => {
      totalScenarios++;

      // Check if all steps passed
      const allPassed = scenario.steps
        .filter(step => !step.hidden) // Ignore Before/After hooks
        .every(step => step.result.status === 'passed');

      if (allPassed) {
        passedScenarios++;
      } else {
        // Collect failed scenario details
        const failedSteps = scenario.steps
          .filter(step => !step.hidden && step.result.status !== 'passed')
          .map(step => ({
            step: step.name,
            status: step.result.status
          }));

        failedScenarios.push({
          feature: feature.name,
          scenario: scenario.name,
          tags: scenario.tags.map(t => t.name).join(', '),
          failedSteps: failedSteps
        });
      }
    });
  });

  const passPercentage = totalScenarios > 0
    ? Math.round((passedScenarios / totalScenarios) * 100)
    : 0;

  const results = {
    total: totalScenarios,
    passed: passedScenarios,
    failed: totalScenarios - passedScenarios,
    passPercentage: passPercentage,
    failedScenarios: failedScenarios,
    threshold: PASS_THRESHOLD // dynamic value from environment
  };

  // Save results for GitHub Actions to read
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));

  console.log('\n Test Results Summary:');
  console.log(`Total Scenarios: ${results.total}`);
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);
  console.log(`Pass %: ${results.passPercentage}%`);
  console.log(`Threshold: ${results.threshold}%\n`);

  // Exit with code 1 if below threshold
  if (passPercentage < results.PASS_THRESHOLD) {
    console.error(`FAILURE: Pass rate ${passPercentage}% is below threshold ${results.PASS_THRESHOLD}%`);
    process.exit(1);
  } else {
    console.log(`SUCCESS: Pass rate ${passPercentage}% meets threshold ${results.PASS_THRESHOLD}%`);
    process.exit(0);
  }
}

calculateResults();
