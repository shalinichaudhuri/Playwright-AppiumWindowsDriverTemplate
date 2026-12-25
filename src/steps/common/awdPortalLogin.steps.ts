/**
 * AWD TA Portal Login step definitions — handle AWD login dialog, dismiss errors,
 * enter credentials, and verify login state.
 * @author Template
 * @module steps/awdPortalLogin
 */
import { Given, When, Then } from '@cucumber/cucumber';
import { ICustomWorld } from '../../support/custom-world';
import AWDPortalLoginPage from '../../pages/common/AWDPortalLogin.page';
import appiumInstance from '../../drivers/appiumInstance';
import logger from '../../utils/logger';
import assert from 'assert';
import axios from 'axios';
import { AppiumPort } from '../../support/config';



When('User handles AWD TA Portal Login with operator {string} and password {string}', { timeout: 180000 }, async function (this: ICustomWorld, operatorId: string, password: string) {
  try {
    // Always create a fresh session so the UIA tree is current
    this.appiumDriver = await appiumInstance.switchToRootSession();
    const awdPage = new AWDPortalLoginPage(this.appiumDriver);

    // Wait up to 30s for the dialog to appear (it may take time after Continue)
    let present = false;
    const pollEnd = Date.now() + 30000;
    while (Date.now() < pollEnd) {
      present = await awdPage.isDialogPresent();
      if (present) break;
      await new Promise<void>(r => setTimeout(r, 2000));
      logger.info('  Polling for AWD dialog...');
    }

    if (present) {
      logger.info('AWD TA Portal Login dialog detected — dismissing error and logging in');
      await awdPage.dismissErrorDialog();
      const stillPresent = await awdPage.isDialogPresent();
      if (stillPresent) {
        await awdPage.login(operatorId, password);
      } else {
        logger.info('AWD dialog closed after dismissing error — no login needed');
      }
    } else {
      logger.info('AWD TA Portal Login dialog not present after 30s — skipping');
    }
  } catch (e: any) {
    logger.warn(`AWD TA Portal Login handling failed: ${e.message} — continuing without AWD login`);
  }
});

When('User handles AWD TA Portal Login dialog', { timeout: 180000 }, async function (this: ICustomWorld) {
 
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  const present = await awdPage.isDialogPresent();
  if (present) {
    logger.info('AWD TA Portal Login dialog detected — dismissing any error');
    await awdPage.dismissErrorDialog();
  } else {
    logger.info('AWD TA Portal Login dialog not present — skipping');
  }
});

When('User logs into AWD with operator {string} and password {string}', { timeout: 120000 }, async function (this: ICustomWorld, operatorId: string, password: string) {
  
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.login(operatorId, password);
});

When('User logs into AWD with operator {string} and password {string} on host {string}', { timeout: 120000 }, async function (this: ICustomWorld, operatorId: string, password: string, awdHost: string) {
 
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.login(operatorId, password, awdHost);
});

/** Preferred: AWD credentials come from AWD_USERNAME / AWD_PASSWORD env vars. */
When('User logs into AWD with operator from the environment', { timeout: 120000 }, async function (this: ICustomWorld) {
  const user = process.env.AWD_USERNAME;
  const pass = process.env.AWD_PASSWORD;
  if (!user || !pass) throw new Error('AWD_USERNAME and AWD_PASSWORD must be set in env/<Workspace>/.env.<ENV> or CI secrets');
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.login(user, pass, process.env.AWD_HOST);
});

When('User dismisses AWD login error dialog', { timeout: 30000 }, async function (this: ICustomWorld) {
  
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.dismissErrorDialog();
});

When('User closes AWD login dialog', { timeout: 30000 }, async function (this: ICustomWorld) {
  
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.closeDialog();
});

Then('User verifies AWD TA Portal Login dialog is displayed', { timeout: 180000 }, async function (this: ICustomWorld) {
 
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  await awdPage.waitForDialog();
  const screenshotRes = await axios.get(`http://127.0.0.1:${AppiumPort.PORT}/session/${this.appiumDriver!.sessionId}/screenshot`).catch(() => null);
  if (screenshotRes) await this.attach(Buffer.from(screenshotRes.data.value, 'base64'), 'image/png');
});

Then('User verifies AWD login error message is {string}', { timeout: 30000 }, async function (this: ICustomWorld, expectedMessage: string) {
 
  this.appiumDriver = await appiumInstance.switchToRootSession();
  const awdPage = new AWDPortalLoginPage(this.appiumDriver);
  const actualMessage = await awdPage.getErrorMessage();
  assert.ok(actualMessage, 'No error message found in AWD login dialog');
  assert.strictEqual(actualMessage, expectedMessage, `Expected "${expectedMessage}" but got "${actualMessage}"`);
});
