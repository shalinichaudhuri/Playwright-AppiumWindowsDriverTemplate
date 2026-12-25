/**
 * TaHub core step definitions — login, workspace nav, fund/account entry, search,
 * tab switching, native TA2000 dialog interactions, and sign-out.
 * @author Template
 * @module steps/tahub
 */
import { Given, When, Then, Before } from '@cucumber/cucumber';
import { ICustomWorld } from '../../support/custom-world';
import TaHubPage from '../../pages/common/TaHub.page'
import TA2000DesktopPage from '../../pages/common/TA2000Desktop.page';
import appiumInstance from '../../drivers/appiumInstance';
import logger from '../../utils/logger';
import assert from 'assert';
import { execSync } from 'child_process';
import axios from 'axios';
import { AppiumPort } from '../../support/config';
import { ExampleWorkspacePage } from '../../pages/example/exampleWorkspace.page';

// Module-level singletons — persist across all scenarios in the session
const taHubPage: TaHubPage = new TaHubPage();

// Appium only needed for @desktop scenarios — start server only, session created on demand
Before({ tags: '@desktop or @desktopsample' }, async function (this: ICustomWorld) {
  try {
    await appiumInstance.startAppiumServer();
  } catch (e: any) {
    logger.warn(`Appium not available: ${e.message} — desktop steps will fail if attempted`);
  }
});

Given('TaHub credentials are {string} and {string}', async function (this: ICustomWorld, username: string, password: string) {
  this.username = username;
  this.password = password;
  logger.info(`TaHub credentials set for operator: ${username}`);
});

/** Preferred: credentials come from env vars TAHUB_USERNAME / TAHUB_PASSWORD (never hard-code them in features). */
Given('TaHub credentials are read from the environment', async function (this: ICustomWorld) {
  const user = process.env.TAHUB_USERNAME;
  const pass = process.env.TAHUB_PASSWORD;
  if (!user || !pass) throw new Error('TAHUB_USERNAME and TAHUB_PASSWORD must be set in env/<Workspace>/.env.<ENV> or CI secrets');
  this.username = user;
  this.password = pass;
  logger.info(`TaHub credentials loaded from environment for operator: ${user}`);
});

Given('All browser instances are closed', async function (this: ICustomWorld) {
  await taHubPage.killAllBrowserInstances();
});

Given('Browser registry is updated and launched', async function (this: ICustomWorld) {
  await taHubPage.updateBrowserRegistry();
});

Given('TaLaunch exe is started', async function (this: ICustomWorld) {
  await taHubPage.launchTaLaunchExe();
});

When('Connect to Browser via CDP', async function (this: ICustomWorld) {
  await taHubPage.connectViaCDP();
  // Sync World with TaHubPage's browser session
  this.page = taHubPage.page!;
  this.context = taHubPage.context!;
  (global as any).page = this.page;
  (global as any).context = this.context;
  logger.info('Connected to Browser via CDP');
});

When('User logs in', async function (this: ICustomWorld) {
  await taHubPage.login(this.username!, this.password!);
});

When('User select workspace {string}', async function (this: ICustomWorld, workspace: string) {
  await taHubPage.selectWorkspace(workspace);
  // Workspace opens a new tab — sync World to the new active page
  this.page = taHubPage.page!;
  (global as any).page = this.page;
});
/* Use the step when test are run with WORKSPACE env variable */
When('User select workspace', async function (this: ICustomWorld) {
  await taHubPage.selectWorkspace();
  // Workspace opens a new tab — sync World to the new active page
  this.page = taHubPage.page!;
  (global as any).page = this.page;
});


When('User select System Fund Sponsor {string}', async function (this: ICustomWorld, value: string) {
  await taHubPage.selectSystemFundSponsor(value);
  this.lastFundSponsor = value;
  (global as any).lastFundSponsor = value;
});

When('User select Profile {string}', async function (this: ICustomWorld, value: string) {
  await taHubPage.selectProfile(value);
  this.lastProfile = value;
  (global as any).lastProfile = value;
});

When('User click Continue', async function (this: ICustomWorld) {
  await taHubPage.clickContinue();
});

When('User enter Fund {string}', async function (this: ICustomWorld, fundno: string) {
  await taHubPage.enterFundNo(fundno);
});

When('User enter Account {string}', async function (this: ICustomWorld, accountno: string) {
  await taHubPage.enterAccountNo(accountno);
});


When('User clicks on Fund {string} and Account {string} from grid with action {string}', { timeout: 120000 }, async function (this: ICustomWorld, fund: string, acc: string, action: string) {
  await taHubPage.selectFromAcctPosGrid(fund, acc, action);
});

When('User clicks Search', { timeout: 120000 }, async function (this: ICustomWorld) {
  await taHubPage.clickSearch();
});


When('User switch to Root window session', { timeout: 120000 }, async function (this: ICustomWorld) {
  this.appiumDriver = await appiumInstance.switchToRootSession();
  logger.info('Switched to Root window session');
});

When('User verifies TA2000 dialog {string} is opened', { timeout: 12000000 }, async function (this: ICustomWorld, dialogName: string) {
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const ta2000Page = new TA2000DesktopPage(this.appiumDriver);
  this.activeDialog = await ta2000Page.getGenericDialog(dialogName);
  const screenshotRes = await axios.get(`http://127.0.0.1:${AppiumPort.PORT}/session/${this.appiumDriver.sessionId}/screenshot`).catch(() => null);
  if (screenshotRes) await this.attach(Buffer.from(screenshotRes.data.value, 'base64'), 'image/png');
});

When('User clicks on {string} link in dialog {string}', { timeout: 1200000 }, async function (this: ICustomWorld, linkText: string, dialogName: string) {
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const ta2000Page = new TA2000DesktopPage(this.appiumDriver);
  await ta2000Page.clickOnButton(linkText, dialogName);
  const screenshotRes = await axios.get(`http://127.0.0.1:${AppiumPort.PORT}/session/${this.appiumDriver.sessionId}/screenshot`).catch(() => null);
  if (screenshotRes) await this.attach(Buffer.from(screenshotRes.data.value, 'base64'), 'image/png');
});

When('User ends Root desktop window session', { timeout: 120000 }, async function (this: ICustomWorld) {
  await appiumInstance.endRootSession(this.appiumDriver);
  this.appiumDriver = undefined;
});

Then('User verifies the TaHub page should be loaded', async function (this: ICustomWorld) {
  const title = await taHubPage.getTitle();
  const url = await taHubPage.getUrl();
  logger.info(`Page title: "${title}"`);
  logger.info(`Page URL: ${url}`);
  assert.ok(title !== undefined, 'Page should have a title');
  logger.info('TaHub page loaded successfully');
});

When('User switch to page {string}', { timeout: 60000 }, async function (this: ICustomWorld, titleContains: string) {
  await taHubPage.switchToPageTitle(titleContains);
  // Sync World to the newly active tab
  this.page = taHubPage.page!;
  (global as any).page = this.page;
  const image = await this.page.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});

When('User switch to primary workspace', { timeout: 60000 }, async function (this: ICustomWorld) {
  await taHubPage.switchToPageTitle();
  // Sync World to the newly active tab
  this.page = taHubPage.page!;
  (global as any).page = this.page;
});

When('User closes current tab', async function (this: ICustomWorld) {
  await taHubPage.closeCurrentTab();
  this.page = null;
  (global as any).page = null;
});

When('User closes the dialog window', async function (this: ICustomWorld) {
  
  await taHubPage.closeDialog(this.context!);
  const image = await this.page!.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});

Then('User verifies the dialog window should open', { timeout: 90000 }, async function (this: ICustomWorld) {
  
  const { title, page } = await taHubPage.verifyDialogOpened(this.context!);
  logger.info(`dialog window opened: "${title}"`);
  this.attach(`dialog window: "${title}"`, 'text/plain');
  const image = await page.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});

Then('User verifies the window should display the {string} view', { timeout: 40000 }, async function (this: ICustomWorld, view: string) {
 
  const { title, page } = await taHubPage.verifyDialogForRoute(this.context!, view);
  logger.info(`Verified window displays "${view}" view — dialog: "${title}"`);
  const image = await page.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});

When('User clicks Done button in the primary workspace', async function (this: ICustomWorld) {
  const pages = this.context!.pages();
  const ccTabPage = pages.find(p => (p.url().includes('/contact') || p.url().includes('/taprocessing')) && !p.url().includes('hsm')) ?? this.page!;
  this.page = ccTabPage;
  (global as any).page = ccTabPage;
  const ccPage = new ExampleWorkspacePage(ccTabPage);
  await ccPage.clickDone();
});


When('User opens Change Configuration dialog in primary workspace', async function (this: ICustomWorld) {
  const pages = this.context!.pages();
  const ccTabPage = pages.find(p => (p.url().includes('/contact') || p.url().includes('/taprocessing')) && !p.url().includes('hsm')) ?? this.page!;
  this.page = ccTabPage;
  (global as any).page = ccTabPage;
  const ccPage = new ExampleWorkspacePage(ccTabPage);
  await ccPage.clickChangeConfiguration();
  const image = await this.page!.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});

When('User signs out from TaHub', { timeout: 30000 }, async function (this: ICustomWorld) {
  await taHubPage.signOutAll();
});

