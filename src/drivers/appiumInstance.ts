/**
 * Shared AppiumDriver singleton — single instance shared across hooks and step files.
 * Ensures startAppiumServer() and stopAppiumServer() operate on the same process handle.
 * @author Template
 * @module drivers/appiumInstance
 */
import AppiumDriver from './AppiumDriver';

const appiumInstance = new AppiumDriver();

export default appiumInstance;
