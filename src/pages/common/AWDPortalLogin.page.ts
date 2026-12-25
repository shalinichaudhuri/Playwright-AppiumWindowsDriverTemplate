/**
 * Page object for the AWD TA Portal Login native dialog via Appium Windows Driver.
 * Handles error dismissal, credential entry, host selection, and login verification.
 * Uses raw axios HTTP calls to the Appium REST API — no WebdriverIO dependency.
 * @author Template
 * @module pages/AWDPortalLogin
 */
import logger from '../../utils/logger';
import axios from 'axios';
import { AppiumPort } from '../../support/config';

/**
 * Interacts with the AWD TA Portal Login CEF popup dialog.
 * Used by awdPortalLogin.steps.ts for AWD-enabled profiles.
 *
 * Uses raw axios HTTP calls to the Appium REST API instead of WebdriverIO's $() / $$()
 * because WebdriverIO transforms the 'name' selector strategy into incorrect XPath
 * that Appium cannot process.
 */
class AWDPortalLoginPage {
  desktopDriver: any;
  dialogName: string;
  private dialogElement: any;

  constructor(desktopDriver: any) {
    this.desktopDriver = desktopDriver;
    this.dialogName = 'AWD TA Portal - Login';
    this.dialogElement = null;
  }

  /** Build the Appium session REST URL from the current driver's session ID. */
  private getSessionUrl(): string {
    return `http://127.0.0.1:${AppiumPort.PORT}/session/${this.desktopDriver.sessionId}`;
  }

  /** Find elements by UIA Name across the entire desktop (Root session). */
  private async findByName(name: string): Promise<any[]> {
    const url = this.getSessionUrl();
    const res = await axios.post(`${url}/elements`, {
      using: 'name',
      value: name,
    }).catch(() => ({ data: { value: [] } }));
    return Array.isArray(res.data.value) ? res.data.value : [];
  }

  /** Find child elements by UIA Name within a parent element's UIA subtree. */
  private async findChildByName(parentElement: any, name: string): Promise<any[]> {
    const url = this.getSessionUrl();
    const parentId = parentElement['element-6066-11e4-a52e-4f735466cecf'] || parentElement['ELEMENT'];
    const res = await axios.post(`${url}/element/${parentId}/elements`, {
      using: 'name',
      value: name,
    }).catch(() => ({ data: { value: [] } }));
    return Array.isArray(res.data.value) ? res.data.value : [];
  }

  /** Find all Edit controls (LocalizedControlType="edit") within a parent element via XPath. */
  private async findChildEditControls(parentElement: any): Promise<any[]> {
    const url = this.getSessionUrl();
    const parentId = parentElement['element-6066-11e4-a52e-4f735466cecf'] || parentElement['ELEMENT'];
    const res = await axios.post(`${url}/element/${parentId}/elements`, {
      using: 'xpath',
      value: '//Edit',
    }).catch(() => ({ data: { value: [] } }));
    return Array.isArray(res.data.value) ? res.data.value : [];
  }

  /** Click an element by its raw element ID. */
  private async clickById(element: any): Promise<void> {
    const url = this.getSessionUrl();
    const id = element['element-6066-11e4-a52e-4f735466cecf'] || element['ELEMENT'];
    await axios.post(`${url}/element/${id}/click`).catch(() => {});
  }

  /** Clear and type text into an edit element. */
  private async typeIntoElement(element: any, text: string): Promise<void> {
    const url = this.getSessionUrl();
    const id = element['element-6066-11e4-a52e-4f735466cecf'] || element['ELEMENT'];
    await axios.post(`${url}/element/${id}/clear`).catch(() => {});
    await axios.post(`${url}/element/${id}/value`, { text });
  }

  /** Check if an element is enabled. Returns false on any error. */
  private async isElementEnabled(element: any): Promise<boolean> {
    try {
      const url = this.getSessionUrl();
      const id = element['element-6066-11e4-a52e-4f735466cecf'] || element['ELEMENT'];
      const res = await axios.get(`${url}/element/${id}/enabled`);
      return res.data.value === true;
    } catch {
      return false;
    }
  }

  /** Wait for the AWD TA Portal Login dialog to appear within the given timeout. */
  async waitForDialog(timeoutMs = 120000) {
    logger.info(`Waiting for AWD TA Portal Login dialog (up to ${timeoutMs}ms)...`);
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const elements = await this.findByName(this.dialogName);
      if (elements.length > 0) {
        this.dialogElement = elements[0];
        logger.info('AWD TA Portal Login dialog found');
        return elements[0];
      }
      await new Promise<void>(r => setTimeout(r, 2000));
      logger.info('  Polling for AWD TA Portal Login dialog...');
    }
    throw new Error(`AWD TA Portal Login dialog not found within ${timeoutMs}ms`);
  }

  /** Check if the AWD login dialog is currently visible. */
  async isDialogPresent(): Promise<boolean> {
    const elements = await this.findByName(this.dialogName);
    if (elements.length > 0) {
      this.dialogElement = elements[0];
      return true;
    }
    return false;
  }

  /** Dismiss an error popup (e.g. "Operator ID Disabled") by clicking OK. */
  async dismissErrorDialog() {
    logger.info('Checking for error dialog inside AWD TA Portal Login...');
    try {
      const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
      if (!dialog) {
        logger.info('No error dialog found');
        return false;
      }
      const okBtns = await this.findChildByName(dialog, 'OK');
      if (okBtns.length > 0) {
        await this.clickById(okBtns[0]);
        await new Promise<void>(r => setTimeout(r, 1000));
        logger.info('Error dialog dismissed (OK clicked)');
        return true;
      }
    } catch {
      // no error dialog present
    }
    logger.info('No error dialog found');
    return false;
  }

  /** Check for known error messages and return the matching text or null. */
  async getErrorMessage(): Promise<string | null> {
    logger.info('Checking for error message in AWD TA Portal Login...');
    const candidates = ['Operator ID Disabled', 'Invalid ID/Password', 'Invalid Password'];
    for (const msg of candidates) {
      const elements = await this.findByName(msg);
      if (elements.length > 0) {
        logger.info(`Error message found: "${msg}"`);
        return msg;
      }
    }
    return null;
  }

  /** Enter the operator ID into the login form. */
  async enterOperatorId(operatorId: string) {
    logger.info(`Entering Operator ID: "${operatorId}"`);
    const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
    if (!dialog) throw new Error('AWD dialog not found for Operator ID entry');
    // LocalizedControlType "edit" — find via XPath //Edit; first control is Operator ID
    const editFields = await this.findChildEditControls(dialog);
    if (editFields.length === 0) throw new Error('Operator ID field (Edit[0]) not found');
    await this.typeIntoElement(editFields[0], operatorId);
    logger.info('Operator ID entered');
  }

  /** Enter the password into the login form. */
  async enterPassword(password: string) {
    logger.info('Entering Password');
    const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
    if (!dialog) throw new Error('AWD dialog not found for Password entry');
    // LocalizedControlType "edit" — find via XPath //Edit; second control is Password
    const editFields = await this.findChildEditControls(dialog);
    if (editFields.length < 2) throw new Error('Password field (Edit[1]) not found');
    await this.typeIntoElement(editFields[1], password);
    logger.info('Password entered');
  }

  /** Select an AWD host from the combo box, only if the field is editable. */
  async selectAwdHost(host: string) {
    logger.info(`Selecting AWD Host: "${host}" (if editable)...`);
    const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
    if (!dialog) throw new Error('AWD dialog not found for host selection');
    const url = this.getSessionUrl();
    const dialogId = dialog['element-6066-11e4-a52e-4f735466cecf'] || dialog['ELEMENT'];
    // Target the combo box specifically — name search returns text/combobox/edit all named "AWD Host:"
    const comboRes = await axios.post(`${url}/element/${dialogId}/elements`, {
      using: 'xpath',
      value: '//ComboBox[@Name="AWD Host:"]',
    }).catch(() => ({ data: { value: [] } }));
    const comboBoxes = Array.isArray(comboRes.data.value) ? comboRes.data.value : [];
    if (comboBoxes.length === 0) {
      logger.info('AWD Host combo box not found — skipping');
      return;
    }
    const isEditable = await this.isElementEnabled(comboBoxes[0]);
    if (!isEditable) {
      logger.info('AWD Host is read-only — skipping');
      return;
    }
    // Find the Edit child inside the enabled combo box and type into it
    const editFields = await this.findChildEditControls(comboBoxes[0]);
    const targetElement = editFields.length > 0 ? editFields[0] : comboBoxes[0];
    await this.typeIntoElement(targetElement, host);
    logger.info(`AWD Host set to: "${host}"`);
  }

  /** Click the Login button on the AWD dialog. */
  async clickLogin() {
    logger.info('Clicking Login button...');
    const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
    if (!dialog) throw new Error('AWD dialog not found for Login click');
    const buttons = await this.findChildByName(dialog, 'Login');
    if (buttons.length === 0) throw new Error('Login button not found');
    await this.clickById(buttons[0]);
    await new Promise<void>(r => setTimeout(r, 3000));
    logger.info('Login button clicked');
  }

  /** Full login flow: wait for dialog, enter credentials, click Login, verify result. */
  async login(operatorId: string, password: string, awdHost?: string) {
    // Dialog should already be confirmed present by the caller — short wait
    await this.waitForDialog(15000);

    await this.enterOperatorId(operatorId);
    await this.enterPassword(password);
    if (awdHost) {
      await this.selectAwdHost(awdHost);
    }
    await this.clickLogin();

    await new Promise<void>(r => setTimeout(r, 5000));

    const hasError = await this.getErrorMessage();
    if (hasError) {
      logger.warn(`AWD login failed: "${hasError}"`);
      await this.dismissErrorDialog();
      throw new Error(`AWD login failed: ${hasError}`);
    }

    const stillPresent = await this.isDialogPresent();
    if (!stillPresent) {
      logger.info('AWD login successful — dialog closed');
    } else {
      logger.warn('AWD login dialog still present after login attempt');
    }
  }

  /** Close the AWD login dialog via the Close button. */
  async closeDialog() {
    logger.info('Closing AWD TA Portal Login dialog...');
    try {
      const dialog = this.dialogElement || (await this.findByName(this.dialogName))[0];
      if (!dialog) {
        logger.warn('Close button not found on AWD dialog');
        return;
      }
      const closeBtns = await this.findChildByName(dialog, 'Close');
      if (closeBtns.length > 0) {
        await this.clickById(closeBtns[0]);
        await new Promise<void>(r => setTimeout(r, 1000));
        logger.info('AWD login dialog closed');
        return;
      }
    } catch {
      // no close button
    }
    logger.warn('Close button not found on AWD dialog');
  }
}

export default AWDPortalLoginPage;
