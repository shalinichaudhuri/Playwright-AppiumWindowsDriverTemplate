/**
 * Cucumber lifecycle hooks — BeforeAll, Before, After, AfterAll.
 * Handles browser kill/launch, DB init, Appium init, failure recovery (generic recovery),
 * screenshot capture on failure, and cleanup.
 * @author Template
 * @module common-hooks
 */

import { ICustomWorld } from './custom-world';
import { Before, After, BeforeAll, AfterAll, Status, setDefaultTimeout } from '@cucumber/cucumber';
import { ITestCaseHookParameter } from '@cucumber/cucumber/lib/support_code_library_builder/types';
import { killprocesses, updateExecutionKey, importJSONResultsToJiraXray as xrayExport } from './common-utils';
import { BrowserContext, Page, expect } from '@playwright/test';
import { spawnSync } from 'child_process';
import { config } from './config';
import { DatabaseHelper } from './db-helper';
import appiumInstance from '../drivers/appiumInstance';

setDefaultTimeout(process.env.PWDEBUG ? -1 : 60 * 1000);
export interface global { }
declare global {
  // eslint-disable-next-line no-var
  var page: Page;
  var context: BrowserContext;
  var afterFeature: number;
  var offenderMap: Map<string, string>;
}

let dbHelper: DatabaseHelper | undefined;

BeforeAll(async function () {
  if (config.browser == "TAHub") {
  //  process.env.ENABLE_DESKTOP_VALIDATION = 'true';
    spawnSync('taskkill /F /IM chrome.exe', [], { shell: true, stdio: 'inherit' });
    spawnSync('taskkill /F /IM msedge.exe', [], { shell: true, stdio: 'inherit' });
    // spawnSync('REG ADD HKCR\\ChromeHTML\\shell\\open\\command /ve /d "\\"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe\\" --remote-debugging-port=9221 --user-data-dir=\\"C:\\dev\\ChromeforCDP\\UserData\\" --single-argument %%1" /f',
    //   [], { shell: true, stdio: 'inherit' });
  }
  await killprocesses();

  // Initialize database helper if enabled
  if (process.env.ENABLE_DB_VALIDATION === 'true') {
    console.log(' Initializing database connection for event validation...');

    try {
      dbHelper = new DatabaseHelper();
      await dbHelper.connect();
      console.log('Hooks: Database connection established');
    } catch (error) {
      console.error('Failed to connect to database:', error);
      console.error('Tests will continue without database validation');
      dbHelper = undefined;
    }
  }
  if (process.env.ENABLE_DESKTOP_VALIDATION === 'true') {
    console.log('Initializing Appium server for desktop validation...');
    try {
      await appiumInstance.startAppiumServer();
      console.log('Appium server started successfully');
    } catch (error) {
      console.error('Failed to start Appium server:', error);
      console.error('Desktop application tests will fail');
    }
  }
});

Before(async function (this: ICustomWorld, { pickle }: ITestCaseHookParameter) {
  this.startTime = new Date();
  this.testName = pickle.name.replace(/\W/g, '-');
  this.feature = pickle;
  this.page = global.page;
  this.context = global.context;
  global.afterFeature = 0;
  global.offenderMap = new Map<string, string>();
  this.lastFundSponsor = (global as any).lastFundSponsor;
  this.lastProfile = (global as any).lastProfile;

  // Inject database helper into world
  if (dbHelper) {
    this.dbHelper = dbHelper;
  }

});

After({ timeout: 300000 }, async function (this: ICustomWorld, { result }: ITestCaseHookParameter) {
  this.page = global.page;
  this.context = global.context;

  if (result) {

    await this.attach(`Status: ${result?.status}. Duration:${result.duration?.seconds}s`);
    // status : PASSED

    // click on respective workspace left nav Home logo when scenario has PASSED
    if (result.status == Status.PASSED && global.afterFeature != 1) {
      // console.log("Scenario Passed, clicking on left side Home logo to reset the page");
      if (this.page && !this.page.isClosed()) 
        await this.page.waitForLoadState('load');
      //var count = await this.page?.locator('//app-side-navigation//*[@id="sideNav"]//*[@tooltip="Home"]').all();
      //await this.page?.locator('//app-side-navigation//*[@id="sideNav"]//*[@tooltip="Home"]').click();
    }

    //status : NOT PASSED
    if (result.status !== Status.PASSED && global.afterFeature != 1) {
      console.log("Status failed.")

      if (this.page) {
        try {
          const image = await this.page.screenshot({ fullPage: true });
          await this.attach(image, 'image/png');
        } catch (e: any) {
          console.warn('Could not take failure screenshot:', e.message);
        }
      }
      // standalone mode
      if (global.afterFeature != 1 && config.browser != "TAHub") {
        try {
          await this.page?.reload();
        } catch (e: any) {
          console.warn('Could not reload page on failure:', e.message);
        }
      }
      // TaHub mode — generic recovery: dismiss dialogs and close extra micro UI tabs.
      // TODO: extend with application-specific recovery (logout, re-launch workspace, etc.)
      if (global.afterFeature != 1 && config.browser == "TAHub") {
        try {
          console.log("Scenario failed — running generic recovery");
          const pages = context.pages().filter(p => !p.isClosed());
          for (const p of pages) {
            const url = p.url();
            // Close secondary tabs opened by the scenario (adapt the filter to your app)
            if (url.includes('messageBridge') && pages.length > 1) {
              await p.close().catch(() => {});
            } else {
              await p.keyboard.press('Escape').catch(() => {});
            }
          }
          await new Promise<void>(r => setTimeout(r, 2000));
          const remaining = context.pages().filter(p => !p.isClosed());
          if (remaining.length > 0) {
            this.page = remaining[0];
            global.page = remaining[0];
          }
        } catch (e: any) {
          console.warn('After hook recovery failed:', e.message);
        }
      }

    }

    global.offenderMap.clear();

  }


});

AfterAll(async function () {
  // Clear cookies via context (no page reference needed)
  try {
    if (global.context) {
      await global.context.clearCookies();
      console.log('Browser cookies cleared');
    }
  } catch (error) {
    console.warn('Could not clear cookies:', error);
  }

  // Clear browser cache via CDP — only if a live page is available
  try {
    if (global.context && global.page && !global.page.isClosed()) {
      const session = await global.context.newCDPSession(global.page);
      await session.send('Network.clearBrowserCache');
      await session.detach();
      console.log('Browser cache cleared');
    }
  } catch (error) {
    console.warn('Could not clear browser cache:', error);
  }
  await new Promise(r => setTimeout(r, 10000));
    //updateExecutionKey();
    //xrayExport();
  //
  //await new Promise(r => setTimeout(r, 10000));
  if (config.browser == "TAHub") {
    spawnSync('taskkill /F /IM chrome.exe', [], { shell: true, stdio: 'inherit' });
    spawnSync('taskkill /F /IM msedge.exe', [], { shell: true, stdio: 'inherit' });
  }
  await killprocesses();

  // Disconnect database helper if it was initialized
  if (dbHelper) {
    console.log('Closing database connection...');
    try {
      await dbHelper.disconnect();
      console.log('Database connection closed');
    } catch (error) {
      console.error(' Error closing database connection:', error);
    }
  }
  console.log('Stopping Appium server...');
  try {
    await appiumInstance.stopAppiumServer();
    
  } catch (error) {
    console.error('Failed to stop Appium server:', error);
  }
  
});


