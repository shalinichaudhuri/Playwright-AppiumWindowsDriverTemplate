
import { setWorldConstructor, World, IWorldOptions } from '@cucumber/cucumber';
import * as messages from '@cucumber/messages';
import { BrowserContext, Page, PlaywrightTestOptions, APIRequestContext } from '@playwright/test';
import { DatabaseHelper } from './db-helper';

/** Constructor parameters for CucumberWorld. */
export interface CucumberWorldConstructorParams {
  parameters: { [key: string]: string };
}

/** Extended World interface with Playwright, Appium, DB, and session fields. */
export interface ICustomWorld extends World {

  debug: boolean;
  feature?: messages.Pickle;
  context?: BrowserContext;
  page?: Page;

  testName?: string;
  startTime?: Date;

  server?: APIRequestContext;

  playwrightOptions?: PlaywrightTestOptions;

  dbHelper?: DatabaseHelper;
  appiumDriver?: any;
  activeDialog?: any;
  mockAgent?: any;
  username?: string;
  password?: string;
  lastFundSponsor?: string;
  lastProfile?: string;
}

/** Concrete Cucumber World implementation registered via setWorldConstructor. */
export class CustomWorld extends World implements ICustomWorld {
  constructor(options: IWorldOptions) {
    super(options);
  }
  debug = false;
  appiumDriver?: any;
  activeDialog?: any;
  mockAgent?: any;
}

setWorldConstructor(CustomWorld);
