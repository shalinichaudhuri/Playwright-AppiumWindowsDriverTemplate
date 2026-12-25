/**
 * TaHub infrastructure page object — handles CDP connection, login, workspace navigation,
 * browser launch/kill, fund/account entry, and tab management for the TaHub platform.
 * @author Template
 * @module pages/TaHub
 */
import { chromium, expect } from '@playwright/test';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { exec, execFile } from 'child_process';
import path from 'path';
import fs from 'fs';
import logger from '../../utils/logger';
import { config } from '../../support/config';

const CDP_PORT = 9221;
const DEBUG_URL = `http://localhost:${CDP_PORT}`;
const TALAUNCH_PATH = config.TALAUNCH_PATH;
const CDP_REG_FILE = path.resolve(__dirname, `../../../${config.cdpRegistryFile.replace('./', '')}`);
const BROWSER_EXE = config.browserExe;       // full quoted path for launching
const BROWSER_EXE_NAME = config.browserExeName; // filename only for taskkill

/**
 * Core page object for TaHub web interactions via Playwright CDP.
 * Used as a module-level singleton in tahub_steps.ts — do NOT recreate per scenario.
 */
class TaHubPage {
  browser: Browser | null;
  context: BrowserContext | null;
  page: Page | null;
  cdpUrl: string;

  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
    this.cdpUrl = DEBUG_URL;
  }

  /** Kill all running Chrome/Edge browser instances via taskkill. */
  async killAllBrowserInstances() {
    logger.info('Killing all Browser instances...');
    await new Promise<void>(r => {
      exec(`taskkill /F /IM ${BROWSER_EXE_NAME} /T`, (err) => {
        if (err) logger.info(`No ${BROWSER_EXE_NAME} instances running (or already closed)`);
        else logger.info(`All ${BROWSER_EXE_NAME} instances killed`);
        r();
      });
    });
    await new Promise<void>(r => setTimeout(r, 1000));
  }

  /** Apply the CDP registry file and launch the browser with remote debugging enabled. */
  async updateBrowserRegistry() {
    logger.info(`Applying registry file: ${CDP_REG_FILE}`);

    if (!fs.existsSync(CDP_REG_FILE)) {
      throw new Error(`Registry file not found: ${CDP_REG_FILE}`);
    }

    await new Promise<void>((resolve) => {
      exec(`reg import "${CDP_REG_FILE}"`, (error, stdout, stderr) => {
        if (error) logger.warn(`Registry update warning: ${error.message}`);
        if (stderr) logger.warn(`regedit stderr: ${stderr}`);
        logger.info('Browser registry updated successfully');
        resolve();
      });
    });

    await new Promise<void>(r => setTimeout(r, 3000));
    await this.launchBrowserWithRemoteDebugging(CDP_PORT);
  }

  /** Launch the browser executable with --remote-debugging-port flag. */
  async launchBrowserWithRemoteDebugging(port = CDP_PORT) {
    logger.info(`Launching Browser with remote debugging on port ${port}...`);
    await new Promise<void>((resolve) => {
      exec(`${BROWSER_EXE} --start-maximized --remote-debugging-port=${port}`, (err) => {
        if (err) logger.warn(`${BROWSER_EXE} launch warning: ${err.message}`);
      });
      setTimeout(resolve, 5000);
    });
    this.cdpUrl = `http://localhost:${port}`;
    logger.info(`Browser launched ${BROWSER_EXE}`);
  }

  /** Start TaLaunch.exe which initializes the TaHub session. */
  async launchTaLaunchExe() {
    logger.info(`Launching TaLaunch.exe: ${TALAUNCH_PATH}`);
    await new Promise<void>((resolve) => {
      execFile(TALAUNCH_PATH, [], (error, stdout) => {
        if (error) logger.warn(`TaLaunch warning: ${error.message}`);
        if (stdout) logger.info(`TaLaunch output: ${stdout}`);
      });
      setTimeout(resolve, 8000);
    });
    logger.info('TaLaunch.exe started');
  }

  /** Connect Playwright to the browser via CDP and locate the TALaunch tab. */
  async connectViaCDP() {
    const url = this.cdpUrl || DEBUG_URL;
    logger.info(`Connecting to browser via CDP at ${url}...`);

    this.browser = await chromium.connectOverCDP(url);
    logger.info('Connected to Browser via CDP');

    const contexts = this.browser.contexts();
    this.context = contexts.length > 0 ? contexts[0] : await this.browser.newContext();

    await new Promise<void>(r => setTimeout(r, 5000));

    const pages = this.context.pages();
    logger.info(`Open tabs: ${pages.length}`);

    for (const p of pages) {
      await p.waitForLoadState('domcontentloaded').catch(() => {});
      const title = await p.title();
      logger.info(`  Tab title: "${title}"`);
      if (title.includes('TALaunch')) {
        this.page = p;
        logger.info(`TALaunch tab found: "${title}"`);
        break;
      }
    }

    if (!this.page) {
      this.page = pages[0] || await this.context.newPage();
      logger.warn('TALaunch tab not found — using first available tab');
    }

    logger.info('Playwright page ready');
    return this.page;
  }

  async getTitle() {
    return await this.page!.title();
  }

  async getUrl() {
    return this.page!.url();
  }

  get usernameInput() {
    return this.page!.frameLocator('#appIframe').locator('input#userId');
  }

  get passwordInput() {
    return this.page!.frameLocator('#appIframe').locator('input#userPassword');
  }

  get loginButton() {
    return this.page!.frameLocator('#appIframe').locator('//span[text()="Log In"]');
  }

  get loginPageReady() {
    return this.page!.frameLocator('#appIframe').locator('//p[text()="Workspaces"]');
  }

  /** Log into TaHub with operator credentials via the #appIframe login form. */
  async login(username: string, password: string) {
    logger.info(`Logging in as: ${username}`);
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
    await this.loginPageReady.waitFor({ timeout: 100000 });
    logger.info('Login successful');
  }

  /** Click a workspace tile on TALaunch and poll until the workspace tab loads. */
  async selectWorkspace(workspace: string = config.WORKSPACE) {
    logger.info(`Selecting workspace: "${workspace}"`);

    // Always start from the TALaunch tab so the workspace nav is available,
    // regardless of what taHubPage.page is pointing to (e.g. after a logout).
    const pages = this.context!.pages();
    for (const p of pages) {
      if (p.isClosed()) continue;
      await p.waitForLoadState('domcontentloaded').catch(() => {});
      const title = await p.title().catch(() => '');
      if (title.includes('TALaunch')) {
        this.page = p;
        logger.info(`Switched to TALaunch tab before workspace selection`);
        break;
      }
    }

    const workspaceLocator = this.page!
      .frameLocator('#appIframe')
      .locator(`//span[text()="${workspace}"]`);

    await workspaceLocator.waitFor({ timeout: 100000 });
    await workspaceLocator.click({ timeout: 100000 });
    logger.info(`Clicked workspace: "${workspace}"`);

    // Poll up to 60s for the workspace tab to finish loading past the Launch Page
    const start = Date.now();
    while (Date.now() - start < 60000) {
      const pages = this.context!.pages();
      logger.info(`Open tabs: ${pages.length}`);
      for (const p of pages) {
        await p.waitForLoadState('domcontentloaded').catch(() => {});
        const title = await p.title();
        logger.info(`  Tab title: "${title}"`);
        if (title.startsWith(workspace) && !title.endsWith('Launch Page')) {
          this.page = p;
          logger.info(`Switched to workspace tab: "${title}"`);
          await this.page.waitForTimeout(15000);
          return;
        }
      }
      await new Promise<void>(r => setTimeout(r, 1000));
    }

    logger.warn(`Workspace tab "${workspace}" not found within 60s — staying on current page`);
  }

  get systemFSDropdown() {
    return this.page!.locator("//*[@automate-id='system-fund-sponsor']");
  }

  get profileInput() {
    // Use label-based selector — works in both workspace config and Change Configuration dialog
    return this.page!.locator("//mat-form-field[.//mat-label[contains(text(),'Profile')]]//input");
  }

  get continueBtn() {
    // #continue-button for workspace config; button text fallback for Change Configuration dialog
    return this.page!.locator("//*[@id='continue-button'] | //button[normalize-space(.)='CONTINUE']").first();
  }
  get selectConfigText(){
    return this.page!.locator('//h5[text()="Select Configuration"] | //h5[text()="Change Configuration"]');
  }

  /** Select a fund sponsor from the autocomplete dropdown. */
  async selectSystemFundSponsor(value: string) {
    logger.info(`Setting System - Fund Sponsor: "${value}"`);
    await this.systemFSDropdown.clear();
    await this.systemFSDropdown.fill(value);
    await this.page!.locator(`//*[@name='autocompleteFundSponsorOption']//*[text()='${value}']`).click();
    logger.info(`System - Fund Sponsor set to: "${value}"`);
  }

  /** Select a profile from the autocomplete dropdown and dismiss it. */
  async selectProfile(value: string) {
    // logger.info(`Setting Profile: "${value}"`);
    // await this.profileInput.clear();
    // await this.profileInput.fill(value);
    // await this.page!.locator(`//*[@name='autocompleteProfileOption']//*[contains(text(),'${value}')]`).click()
    //   .catch(() => logger.warn('No dropdown suggestion clicked — value may already be set'));
    // logger.info(`Profile set to: "${value}"`);
    // await this.selectConfigText.click();
    
  // Split by comma, trim whitespace, and filter out empty entries
  const candidates = value.split(',').map(v => v.trim()).filter(Boolean);
  let selected = false;

  logger.info(`Trying to set Profile from options: "${value}"`);

  for (const candidate of candidates) {
    await this.profileInput.clear();
    await this.profileInput.fill(candidate);

    const optionLocator = this.page!.locator(`//*[@name='autocompleteProfileOption']//*[contains(text(),'${candidate}')]`);

    try {
      // Wait up to 2 seconds to see if this suggestion appears in the dropdown
      await optionLocator.waitFor({ state: 'visible', timeout: 2000 });
      await optionLocator.click();
      logger.info(`Successfully set Profile to: "${candidate}"`);
      selected = true;
      break; // Stop looking once the first valid one is found and clicked
    } catch (e) {
      logger.warn(`Profile option "${candidate}" not found in dropdown, trying next...`);
    }
  }

  // Fallback if none of the comma-separated options were explicitly found via dropdown click
  if (!selected && candidates.length > 0) {
    const fallback = candidates[0];
    logger.warn(`None of the dropdown options matched. Falling back to first value: "${fallback}"`);
    await this.profileInput.clear();
    await this.profileInput.fill(fallback);
    await this.page!.locator(`//*[@name='autocompleteProfileOption']//*[contains(text(),'${fallback}')]`).click()
      .catch(() => logger.warn('No dropdown suggestion clicked during fallback'));
  }

  await this.selectConfigText.click();

  }

  /** Click Continue if enabled, otherwise click Cancel. */
  async clickContinue() {
    logger.info('Clicking Continue button...');
    const isEnabled = await this.continueBtn.isEnabled({ timeout: 5000 }).catch(() => false);
    if (isEnabled) {
      await this.continueBtn.click();
      await this.page!.waitForURL(/\/(taprocessing|contact)$/);
      logger.info('Continue clicked');
    } else {
      logger.warn('Continue button is disabled — clicking Cancel');
      await this.page!.locator("//*[normalize-space(.)='CANCEL'] | //*[normalize-space(.)='Cancel']").first().click({ timeout: 5000 }).catch(() => {});
      logger.info('Cancel clicked (Continue was disabled)');
    }
  }

  async checkForOperatorWarning(){

  }
  
  /** Enter a fund number prefix and select the first matching option from the listbox. */
  async enterFundNo(fundno: string) {
    await new Promise<void>(r => setTimeout(r, 5000));
    logger.info(`Entering fund number: "${fundno}"`);
    const fundPrefix = fundno.split(' - ')[0].trim();
    await this.page!.locator("//*[@automate-id='fund']").clear();
    await this.page!.locator("//*[@automate-id='fund']").fill(fundPrefix);
    await this.page!.locator("//*[@role='listbox']//*[@role='option']").first().waitFor({ timeout: 15000 });
    await this.page!.locator("//*[@role='listbox']//*[@role='option']").first().click();
    logger.info(`Fund number entered: "${fundno}"`);
  }

  /** Enter an account number into the account field. */
  async enterAccountNo(accountno: string) {
      await new Promise<void>(r => setTimeout(r, 5000));
    logger.info(`Entering account number: "${accountno}"`);
    await this.page!.locator("//*[@automate-id='account']").fill(accountno);
    logger.info(`Account number entered: "${accountno}"`);
  }

  /** Select a row from the Account Position grid and trigger an action (e.g. Financials F3). */
  async selectFromAcctPosGrid(fund: string, acc: string, action: string) {
    logger.info(`Selecting grid row — Fund: "${fund}", Account: "${acc}", Action: "${action}"`);
    const row = this.page!.locator(
      `//*[@role='rowgroup']//*[@role='row'][.//*[@role='gridcell'][@col-id='fundCode']//*[text()='${fund}'] and .//*[@role='gridcell'][@col-id='accountNumber'][text()='${acc}']]`
    );
    await row.waitFor({ timeout: 120000 });
    await row.click();
    const actionButton = row.locator(`//*[@role='gridcell'][@col-id='actions']//button`);
    await actionButton.waitFor({ timeout: 120000 });
    await actionButton.click();
    await this.page!.locator(`//button//*[text()='${action}']`).click({ timeout: 6000 });
    await new Promise<void>(r => setTimeout(r, 10000));
    logger.info(`Grid action "${action}" clicked`);
  }

  /** Click the Search button. */
  async clickSearch() {
    logger.info('Clicking Search button...');
    await this.page!.locator('//button[@automate-id="search"]').click({ timeout: 120000 });
    logger.info('Search clicked');
  }

  /** Switch to a browser tab whose title contains the given string. */
  async switchToPageTitle(titleContains: string=config.WORKSPACE) {
    logger.info(`Switching to tab with title containing: "${titleContains}"`);
    const start = Date.now();
    while (Date.now() - start < 60000) {
      const pages = this.context!.pages();
      for (const p of pages) {
        await p.waitForLoadState('domcontentloaded').catch(() => {});
        const title = await p.title();
        if (title.includes(titleContains) && !title.endsWith('Launch Page')) {
          this.page = p;
          logger.info(`Switched to tab: "${title}"`);
          return;
        }
      }
      await new Promise<void>(r => setTimeout(r, 50000));
    }
    throw new Error(`Tab with title containing "${titleContains}" not found within 30s`);
  }

 

  /** Close the currently active browser tab. */
  async closeCurrentTab() {
    logger.info(`Closing tab: "${await this.page!.title()}"`);
    await this.page!.close();
    this.page = null;
  }

  /** Sign out from TALaunch via the menu dropdown. */
  async signOutAll() {
    logger.info(`Signing out from TALaunch as`);
    await this.switchToPageTitle('TALaunch');
    await this.page!.frameLocator('#appIframe').locator("//span[@class='menu']//button").click({ timeout: 15000 });
    await this.page!.frameLocator('#appIframe').locator("//button//span[text()='Sign Out All']").click({ timeout: 10000 });
    await this.page!.frameLocator('#appIframe').locator("//button//span[text()='Yes | Sign out']").click({ timeout: 10000 });
    logger.info('Signed out from TALaunch');
  }

  /** Map of route name -> dialog title keyword. Fill in for your application. */
  private readonly routeToTitleKeyword: Record<string, string> = {
    'ExampleRoute': 'Example',
  };

  async waitForDialog(context: BrowserContext, timeoutMs = 80000): Promise<{ title: string; page: Page }> {
    logger.info('Waiting for dialog on application page...');
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const pages = context.pages();
      for (const p of pages) {
        const dialog = p.locator('[role="dialog"]').first();
        const count = await dialog.count().catch(() => 0);
        if (count > 0) {
          let title = await dialog.locator('[class*="dialog-header"]').textContent().catch(() => '');
          if (!title?.trim()) {
            title = await dialog.locator('[class*="gowire-title"]').first().textContent().catch(() => '');
          }
          const trimmed = title?.trim() ?? '';
          if (trimmed) {
            logger.info(`dialog found — title: "${trimmed}"`);
            return { title: trimmed, page: p };
          }
        }
      }
      await new Promise<void>(r => setTimeout(r, 500));
    }
    throw new Error(`dialog not found within ${timeoutMs}ms`);
  }

  async verifyDialogOpened(context: BrowserContext) {
    const { title, page } = await this.waitForDialog(context);
    expect(title.length).toBeGreaterThan(0);
    return { title, page };
  }

async closeDialog(context: BrowserContext) {
  logger.info('Closing dialogs using Escape key...');
  const pages = context.pages();
  let totalClosed = 0;

  for (const p of pages) {
    while (true) {
      // Check if any dialogs are still present
      const dialogs = p.locator('[role="dialog"]');
      const count = await dialogs.count().catch(() => 0);

      if (count === 0) {
        break;
      }

      try {
        // Press the Escape key on the page
        await p.keyboard.press('Escape');
        totalClosed++;
        logger.info('Pressed Escape to close a dialog');

        // Brief pause for the dialog animation/DOM to update
        await p.waitForTimeout(300);

        // Safety check: if pressing Escape didn't reduce the count, 
        // the dialog might not support keyboard dismissal.
        const newCount = await dialogs.count().catch(() => count);
        if (newCount >= count) {
          logger.warn('Escape key did not close the dialog. Stopping loop for this page.');
          break;
        }
      } catch (error) {
        logger.warn(`Failed to press Escape: ${error.message}`);
        break;
      }
    }
  }

  if (totalClosed > 0) {
    logger.info(`Successfully processed dialog closure using Escape key.`);
  } else {
    logger.info('No dialogs found.');
  }
}
  async verifyDialogForRoute(context: BrowserContext, targetRoute: string) {
    const { title, page } = await this.waitForDialog(context);
    const keyword = this.routeToTitleKeyword[targetRoute] ?? targetRoute;
    logger.info(`Verifying dialog title contains "${keyword}" for route "${targetRoute}"`);
    expect(title.toLowerCase()).toContain(keyword.toLowerCase());
    logger.info(`Verified: dialog "${title}" matches route "${targetRoute}"`);
    return { title, page };
  }


  /** Close the Playwright browser connection. */
  async close() {
    try {
      if (this.browser) {
        await this.browser.close();
        this.browser = null;
        logger.info('Browser connection closed');
      }
    } catch (e: any) {
      logger.warn(`Close warning: ${e.message}`);
    }
  }
}

export default TaHubPage;
