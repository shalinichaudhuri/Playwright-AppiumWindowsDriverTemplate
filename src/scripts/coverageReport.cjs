/**
 * Test automation coverage report generator.
 *
 * Scans Cucumber .feature files and reports scenario counts per automation
 * status, based on tags (@automated, @notautomated, @in-progress, @skip) and
 * JIRA tags (@PROJ-123). Writes an HTML dashboard and a Markdown report.
 *
 * Configuration (env vars, all optional):
 *   COVERAGE_FEATURE_DIR   Directory to scan, relative to project root (default: features)
 *   COVERAGE_REPORT_TITLE  Title shown in the reports (default: Test Automation Coverage)
 *   COVERAGE_REPORT_NAME   Output file base name in reports/ (default: coverage-report)
 *   COVERAGE_JIRA_PREFIX   JIRA tag prefix used to find ticket links (default: PROJ)
 *   COVERAGE_TC_PREFIX     Test-case tag prefix (default: TC)
 *   COVERAGE_SKIP_SCENARIOS  Comma-separated scenario names to ignore
 *                            (default: Initial Set up,Logout from TaHub)
 */
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '../../');
const featureDirRel = process.env.COVERAGE_FEATURE_DIR || 'features';
const targetFeatureDir = path.resolve(projectRoot, featureDirRel);
const REPORT_TITLE = process.env.COVERAGE_REPORT_TITLE || 'Test Automation Coverage';
const REPORT_NAME = process.env.COVERAGE_REPORT_NAME || 'coverage-report';
const JIRA_PREFIX = process.env.COVERAGE_JIRA_PREFIX || 'PROJ';
const TC_PREFIX = process.env.COVERAGE_TC_PREFIX || 'TC';
const SKIP_SCENARIOS = (process.env.COVERAGE_SKIP_SCENARIOS || 'Initial Set up,Logout from TaHub')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

console.log('--- Coverage Scanner ---');
console.log('Project Root:', projectRoot);
console.log('Target Feature Directory:', targetFeatureDir);

function getFeatureFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      if (file !== 'node_modules' && file !== '.git') {
        getFeatureFiles(filePath, fileList);
      }
    } else if (file.endsWith('.feature')) {
      fileList.push(filePath);
    }
  });

  return fileList;
}

function scanFeatureFiles() {
  const featureFiles = getFeatureFiles(targetFeatureDir);
  console.log(`Found a total of ${featureFiles.length} .feature file(s) in the target directory.`);

  const results = [];

  for (const filePath of featureFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    const featureInfo = {
      file: path.relative(projectRoot, filePath).replace(/\\/g, '/'),
      featureName: '',
      featureTags: [],
      featureAutomated: false,
      scenarios: [],
      totalScenarios: 0,
      automatedCount: 0,
      notAutomatedCount: 0,
      inProgressCount: 0,
    };

    let currentTags = [];
    let currentReason = '';

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i].trim();

      // "# Reason- <text>" comments explain why a scenario is excluded
      if (rawLine.startsWith('#')) {
        const cleanComment = rawLine.replace(/^#+\s*/, '');
        if (cleanComment.startsWith('Reason-') || cleanComment.startsWith('#Reason-')) {
          currentReason = cleanComment.replace(/^#?Reason-\s*/, '').trim();
          continue;
        }
      }

      if (rawLine.startsWith('@') || (rawLine.startsWith('#') && rawLine.includes('@'))) {
        const cleanTagLine = rawLine.replace(/^#+\s*/, '');
        if (cleanTagLine.startsWith('@') && !cleanTagLine.startsWith('@{')) {
          const tags = cleanTagLine.match(/@[\w-]+/g) || [];
          if (i + 1 < lines.length && lines[i + 1].trim().replace(/^#+\s*/, '').startsWith('Feature:')) {
            featureInfo.featureTags = tags;
            featureInfo.featureAutomated = tags.includes('@automated');
          } else {
            currentTags = currentTags.concat(tags);
          }
        }
      }

      if (rawLine.startsWith('Feature:')) {
        featureInfo.featureName = rawLine.replace('Feature:', '').trim();
      }

      // Commented-out scenarios count as excluded
      const isCommentedScenario = rawLine.startsWith('#') && (rawLine.includes('Scenario:') || rawLine.includes('Scenario Outline:'));
      const isActiveScenario = rawLine.startsWith('Scenario:') || rawLine.startsWith('Scenario Outline:');

      if (isActiveScenario || isCommentedScenario) {
        const scenarioName = rawLine
          .replace(/^#+\s*/, '')
          .replace(/^Scenario( Outline)?:\s*/, '')
          .trim();

        if (SKIP_SCENARIOS.includes(scenarioName)) {
          currentTags = [];
          currentReason = '';
          continue;
        }

        const allTags = [...featureInfo.featureTags, ...currentTags];
        const isExplicitNotAutomated = allTags.includes('@notautomated') || allTags.includes('@not-automated');
        const isSkip = allTags.includes('@skip') || allTags.includes('@skipped');
        const isInProgress = allTags.includes('@in-progress') || allTags.includes('@inprogress');

        let status = 'Automated';
        if (isCommentedScenario || isExplicitNotAutomated || isSkip) {
          if (currentReason) {
            status = `Excluded: ${currentReason}`;
          } else if (isSkip) {
            status = 'Skipped';
          } else {
            status = 'Not Automated';
          }
        } else if (isInProgress) {
          status = 'In Progress';
        }

        const jiraTag = currentTags.find(t => t.startsWith(`@${JIRA_PREFIX}-`)) || '';
        const tcTag = currentTags.find(t => t.startsWith(`@${TC_PREFIX}-`)) || '';

        featureInfo.scenarios.push({
          name: scenarioName,
          tags: currentTags,
          tcTag,
          jiraTag,
          status,
        });

        featureInfo.totalScenarios++;
        if (status === 'Automated') {
          featureInfo.automatedCount++;
        } else if (status === 'In Progress') {
          featureInfo.inProgressCount++;
        } else {
          featureInfo.notAutomatedCount++;
        }

        currentTags = [];
        currentReason = '';
      }
    }

    if (featureInfo.totalScenarios > 0) {
      results.push(featureInfo);
    }
  }

  return results;
}

function totals(results) {
  const t = { scenarios: 0, automated: 0, notAutomated: 0, inProgress: 0 };
  results.forEach(r => {
    t.scenarios += r.totalScenarios;
    t.automated += r.automatedCount;
    t.notAutomated += r.notAutomatedCount;
    t.inProgress += r.inProgressCount;
  });
  t.pct = t.scenarios > 0 ? ((t.automated / t.scenarios) * 100).toFixed(1) : '0.0';
  return t;
}

function generateMarkdownReport(results) {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const t = totals(results);

  let md = `# ${REPORT_TITLE} Report\n\n`;
  md += `**Generated:** ${now}\n\n`;
  md += `## Summary\n\n`;
  md += `| Metric | Count |\n`;
  md += `|---|---|\n`;
  md += `| Total Feature Files | ${results.length} |\n`;
  md += `| Total Scenarios | ${t.scenarios} |\n`;
  md += `| Automated | ${t.automated} |\n`;
  md += `| Not Automated / Excluded | ${t.notAutomated} |\n`;
  md += `| In Progress | ${t.inProgress} |\n`;
  md += `| **Coverage** | **${t.pct}%** |\n\n`;

  md += `## Coverage by Feature\n\n`;
  md += `| Feature File | Feature Name | Total | Automated | Not Automated / Excl. | In Progress | Coverage |\n`;
  md += `|---|---|---|---|---|---|---|\n`;

  results.forEach(r => {
    const pct = r.totalScenarios > 0 ? ((r.automatedCount / r.totalScenarios) * 100).toFixed(0) : '0';
    md += `| ${r.file} | ${r.featureName} | ${r.totalScenarios} | ${r.automatedCount} | ${r.notAutomatedCount} | ${r.inProgressCount} | ${pct}% |\n`;
  });

  md += `\n## Scenario Detail\n\n`;

  results.forEach(r => {
    md += `### ${r.featureName}\n\n`;
    md += `**File:** \`${r.file}\`\n\n`;
    md += `| TC Tag | Scenario | JIRA | Status |\n`;
    md += `|---|---|---|---|\n`;
    r.scenarios.forEach(s => {
      let statusIcon = '✅';
      if (s.status.includes('In Progress')) statusIcon = '🔧';
      else if (s.status.includes('Excluded') || s.status.includes('Not') || s.status.includes('Skipped')) statusIcon = '⚠️';

      const jiraLink = s.jiraTag ? s.jiraTag.replace('@', '') : '-';
      md += `| ${s.tcTag || '-'} | ${s.name} | ${jiraLink} | ${statusIcon} ${s.status} |\n`;
    });
    md += `\n`;
  });

  return md;
}

function generateHtmlReport(results) {
  const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const t = totals(results);
  const coveragePct = t.pct;

  let html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${REPORT_TITLE}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; color: #333; padding: 24px; }
  h1 { color: #1a3a5c; margin-bottom: 4px; }
  .timestamp { color: #888; font-size: 14px; margin-bottom: 24px; }
  .summary { display: flex; gap: 16px; margin-bottom: 32px; flex-wrap: wrap; }
  .card { background: white; border-radius: 8px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); min-width: 140px; text-align: center; }
  .card .number { font-size: 32px; font-weight: 700; }
  .card .label { font-size: 13px; color: #666; margin-top: 4px; }
  .card.coverage .number { color: ${parseFloat(coveragePct) >= 80 ? '#22c55e' : parseFloat(coveragePct) >= 50 ? '#f59e0b' : '#ef4444'}; }
  .card.automated .number { color: #22c55e; }
  .card.not-automated .number { color: #ef4444; }
  .card.in-progress .number { color: #f59e0b; }
  table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 24px; }
  th { background: #1a3a5c; color: white; padding: 10px 14px; text-align: left; font-size: 13px; }
  td { padding: 8px 14px; border-bottom: 1px solid #eee; font-size: 13px; }
  tr.clickable-row { cursor: pointer; transition: background 0.2s; }
  tr.clickable-row:hover td { background: #e2e8f0; }
  .status-auto { color: #22c55e; font-weight: 600; }
  .status-not { color: #ef4444; font-weight: 600; }
  .status-wip { color: #f59e0b; font-weight: 600; }
  .bar { height: 8px; border-radius: 4px; background: #e5e7eb; overflow: hidden; width: 100px; display: inline-block; vertical-align: middle; margin-left: 8px; }
  .bar-fill { height: 100%; border-radius: 4px; }
  .bar-green { background: #22c55e; }
  .bar-yellow { background: #f59e0b; }
  .bar-red { background: #ef4444; }
  h2 { color: #1a3a5c; margin: 24px 0 12px; }
  .file-path { color: #888; font-size: 12px; font-family: monospace; }

  details { background: white; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 16px; overflow: hidden; transition: background-color 0.5s ease; }
  summary { padding: 14px 18px; background: #fff; cursor: pointer; font-size: 16px; font-weight: 600; color: #1a3a5c; display: flex; align-items: center; justify-content: space-between; user-select: none; }
  summary:hover { background: #f8fafc; }
  details[open] summary { border-bottom: 1px solid #eee; background: #f8fafc; }
  details .content-padding { padding: 16px; }
  details table { margin-bottom: 0; box-shadow: none; }
</style>
<script>
  function openFeature(featureId) {
    const details = document.getElementById(featureId);
    if (details) {
      details.open = true;
      details.scrollIntoView({ behavior: 'smooth', block: 'start' });
      details.style.backgroundColor = '#eff6ff';
      setTimeout(() => {
        details.style.backgroundColor = '';
      }, 1000);
    }
  }
</script>
</head>
<body>
<h1>${REPORT_TITLE}</h1>
<div class="timestamp">Generated: ${now}</div>

<div class="summary">
  <div class="card"><div class="number">${results.length}</div><div class="label">Feature Files</div></div>
  <div class="card"><div class="number">${t.scenarios}</div><div class="label">Total Scenarios</div></div>
  <div class="card automated"><div class="number">${t.automated}</div><div class="label">Automated</div></div>
  <div class="card not-automated"><div class="number">${t.notAutomated}</div><div class="label">Not Automated / Excl.</div></div>
  <div class="card in-progress"><div class="number">${t.inProgress}</div><div class="label">In Progress</div></div>
  <div class="card coverage"><div class="number">${coveragePct}%</div><div class="label">Coverage</div></div>
</div>

<h2>Coverage by Feature</h2>
<table>
<tr><th>Feature</th><th>Total</th><th>Automated</th><th>Not Automated</th><th>In Progress</th><th>Coverage</th></tr>`;

  results.forEach((r, index) => {
    const pct = r.totalScenarios > 0 ? ((r.automatedCount / r.totalScenarios) * 100).toFixed(0) : 0;
    const barClass = pct >= 80 ? 'bar-green' : pct >= 50 ? 'bar-yellow' : 'bar-red';
    html += `<tr class="clickable-row" onclick="openFeature('feature-${index}')" title="Click to view scenario details">
  <td>${r.featureName}<br><span class="file-path">${r.file}</span></td>
  <td>${r.totalScenarios}</td>
  <td>${r.automatedCount}</td>
  <td>${r.notAutomatedCount}</td>
  <td>${r.inProgressCount}</td>
  <td>${pct}% <div class="bar"><div class="bar-fill ${barClass}" style="width:${pct}%"></div></div></td>
</tr>`;
  });

  html += `</table>

<h2>Scenario Detail</h2>`;

  results.forEach((r, index) => {
    const pct = r.totalScenarios > 0 ? ((r.automatedCount / r.totalScenarios) * 100).toFixed(0) : 0;
    html += `<details id="feature-${index}">
<summary>
  <span>${r.featureName}</span>
  <span class="file-path">${r.file} &nbsp;|&nbsp; <strong>${r.totalScenarios} Scenarios (${pct}% Automated)</strong></span>
</summary>
<div class="content-padding">
  <table>
  <tr><th>TC</th><th>Scenario</th><th>JIRA</th><th>Status</th></tr>`;
    r.scenarios.forEach(s => {
      let statusClass = 'status-auto';
      let statusIcon = '✅';
      if (s.status.includes('In Progress')) {
        statusClass = 'status-wip';
        statusIcon = '🔧';
      } else if (s.status.includes('Excluded') || s.status.includes('Not') || s.status.includes('Skipped')) {
        statusClass = 'status-not';
        statusIcon = '⚠️';
      }
      const jira = s.jiraTag ? s.jiraTag.replace('@', '') : '-';
      html += `<tr>
  <td>${s.tcTag || '-'}</td>
  <td>${s.name}</td>
  <td>${jira}</td>
  <td><span class="${statusClass}">${statusIcon} ${s.status}</span></td>
</tr>`;
    });
    html += `</table>
</div>
</details>`;
  });

  html += `
<div style="text-align: center; margin-top: 40px; margin-bottom: 20px;">
  <a href="#" onclick="window.scrollTo({top: 0, behavior: 'smooth'}); return false;" style="color: #1a3a5c; text-decoration: none; font-weight: 600; padding: 10px 20px; background: white; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); display: inline-block;">⬆ Back to Top</a>
</div>
</body></html>`;
  return html;
}

const results = scanFeatureFiles();

if (results.length === 0) {
  console.error(`\n❌ ERROR: No .feature files with scenarios found inside: ${targetFeatureDir}`);
  process.exit(1);
}

const mdReport = generateMarkdownReport(results);
const htmlReport = generateHtmlReport(results);

const reportsDir = path.join(projectRoot, 'reports');
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

fs.writeFileSync(path.join(reportsDir, `${REPORT_NAME}.md`), mdReport);
fs.writeFileSync(path.join(reportsDir, `${REPORT_NAME}.html`), htmlReport);

const t = totals(results);
console.log('\n✅ Coverage Report Generated Successfully!');
console.log('==========================================');
console.log(`Features: ${results.length}`);
console.log(`Scenarios: ${t.scenarios} (Automated: ${t.automated}, Not Automated/Excluded: ${t.notAutomated}, In Progress: ${t.inProgress})`);
console.log(`Coverage: ${t.pct}%`);
console.log('\nReports saved to:');
console.log(`  ${path.join(reportsDir, `${REPORT_NAME}.md`)}`);
console.log(`  ${path.join(reportsDir, `${REPORT_NAME}.html`)}`);
