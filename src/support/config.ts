/**
 * Framework configuration — browser type, CDP port, paths, and environment-driven settings.
 * Supports Chrome/Edge switching via the DEFAULT env var.
 * @author Template
 * @module config
 */
import { LaunchOptions } from '@playwright/test';

require('dotenv').config({
  path: './env/' + process.env.WORKSPACE + '/.env.' + process.env.ENV
})


const browserOptionsEdge: LaunchOptions = {
  slowMo: 0,
  headless: false,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--start-maximized'],
  channel: 'msedge'
};
const browserOptionsChrome: LaunchOptions = {
  slowMo: 0,
  headless: false,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--start-maximized'],
  channel: 'chrome'
};
const browserOptions: LaunchOptions = {
  slowMo: 0,
  headless: false,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--start-maximized'],
  firefoxUserPrefs: {
    'media.navigator.streams.fake': true,
    'media.navigator.permission.disabled': true,
  }
};


/** TaLaunch.exe installation path. */
export const TaHubFilePath = {
  FILE_PATH: process.env.TALAUNCH_PATH || "C:/Program Files/TaHub/TaLaunch.exe"
};

/** Chrome user-data-dir for CDP remote debugging. */
export const ChromeProfilePath = {
  FILE_PATH: process.env.CDP_USER_DATA_DIR || "C:/dev/ChromeforCDP/UserData"
};

/** CDP remote debugging port. */
export const PortNumber = {
  PORT: "9221"
};
/** Appium Windows Driver port. */
export const AppiumPort = {
  PORT: parseInt(process.env.APPIUM_PORT || '4724', 10)
};
/** Path to the Chrome CDP registry tweak file. */
export const ChromeRegistryFilePath = {
  CHROME_REG_FILE_PATH: "./registry/ChromeForCDPRegEdit.reg"
};
const cdpBrowser = (process.env.DEFAULT || 'chrome').toLowerCase();

/** Main configuration object — browser, CDP, workspace, and environment settings. */
export const config = {
  browser: process.env.BROWSER || 'TAHub',
  default: cdpBrowser,
  browserExe: cdpBrowser === 'edge'
    ? '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"'
    : '"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"',
  browserExeName: cdpBrowser === 'edge' ? 'msedge.exe' : 'chrome.exe',
  cdpRegistryFile: cdpBrowser === 'edge'
    ? './registry/EdgeForCDPRegEdit.reg'
    : './registry/ChromeForCDPRegEdit.reg',
  browserOptionsEdge,
  browserOptionsChrome,
  browserOptions,
  WORKSPACE: process.env.WORKSPACE || 'Example Workspace',
  TALAUNCH_PATH: process.env.TALAUNCH_PATH || 'C:\\Program Files\\TaHub\\TaLaunch.exe',
  ENVIRONMENT: process.env.ENVIRONMENT || "",// PROVIDE THIS VARIABLE IF YOU HAVE MULTIPLE TILES IN THE TALAUNCH BASED ON YOUR APPLICATION ENV OTHERWISE JUST KEEP IT BLANK.
};
