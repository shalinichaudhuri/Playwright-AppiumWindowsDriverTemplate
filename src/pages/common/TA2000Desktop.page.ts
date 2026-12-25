/**
 * Page object for native TA2000 Desktop dialog interactions via Appium Windows Driver.
 * @author Template
 * @module pages/TA2000Desktop
 */
import logger from '../../utils/logger';
import axios from 'axios';
import { AppiumPort } from '../../support/config';

/**
 * Page object for interacting with native TA2000 Desktop dialogs via Appium Windows Driver.
 *
 * Uses raw axios HTTP calls to the Appium REST API instead of WebdriverIO's $() / $$()
 * because WebdriverIO transforms the 'name' selector strategy into incorrect XPath
 * that Appium cannot process.
 *
 * Requires Appium running as Administrator — native Win32 dialogs (ClassName #32770)
 * are owned by elevated TA2000 processes and invisible to non-admin UIA access.
 *
 * Used by:
 *   - "User verifies TA2000 dialog {string} is opened" step in tahub_steps.ts
 *   - "User clicks on {string} link in dialog {string}" step in tahub_steps.ts
 */
class TA2000DesktopPage {
  desktopDriver: any;
  activeDialogName: string | null;
  private dialogElement: any;

  constructor(desktopDriver: any) {
    this.desktopDriver = desktopDriver;
    this.activeDialogName = null;
    this.dialogElement = null;
  }

  /** Build the Appium session REST URL from the current driver's session ID. */
  private getSessionUrl(): string {
    return `http://127.0.0.1:${AppiumPort.PORT}/session/${this.desktopDriver.sessionId}`;
  }

  /**
   * Find elements by UIA Name property across the entire desktop (Root session).
   * POST /elements with {"using":"name","value":"..."} — no selector transformation.
   */
  private async findByName(name: string): Promise<any[]> {
    const url = this.getSessionUrl();
    const res = await axios.post(`${url}/elements`, {
      using: 'name',
      value: name,
    }).catch(() => ({ data: { value: [] } }));
    return Array.isArray(res.data.value) ? res.data.value : [];
  }

  /**
   * Find elements by UIA Name within a parent element's UIA subtree.
   * POST /element/{parentId}/elements — scopes search, prevents cross-window matches.
   *
   * Critical for common names like "Close", "Cancel", "OK" that appear
   * in dozens of places across the desktop.
   */
  private async findChildByName(parentElement: any, name: string): Promise<any[]> {
    const url = this.getSessionUrl();
    const parentId = parentElement['element-6066-11e4-a52e-4f735466cecf'] || parentElement['ELEMENT'];
    const res = await axios.post(`${url}/element/${parentId}/elements`, {
      using: 'name',
      value: name,
    }).catch(() => ({ data: { value: [] } }));
    return Array.isArray(res.data.value) ? res.data.value : [];
  }

  /**
   * Click a native Win32 element by its raw element ID.
   * Clicks twice with a 300ms gap — first sets UIA focus, second invokes the action.
   */
  private async clickById(element: any): Promise<void> {
    const url = this.getSessionUrl();
    const id = element['element-6066-11e4-a52e-4f735466cecf'] || element['ELEMENT'];
    await axios.post(`${url}/element/${id}/click`).catch(() => {});
    await new Promise<void>(r => setTimeout(r, 300));
    await axios.post(`${url}/element/${id}/click`).catch(() => {});
  }

  /**
   * Poll for a native TA2000 dialog by its UIA Name property.
   * Searches the entire desktop via Root session. Polls every 2s for up to 120s.
   *
   * Caches the found dialog element for use by clickOnButton() to avoid
   * re-searching the entire desktop for every button click.
   *
   * @param dialogName - exact UIA Name of the dialog (e.g. "Financial Transactions (Retail)")
   * @returns the raw element object from the Appium REST API
   * @throws if the dialog is not found within 120s
   */
  async getGenericDialog(dialogName: string) {
    logger.info(`Looking for dialog: "${dialogName}"`);
    const startTotal = Date.now();
    const timeoutMs = 120000;

    while (Date.now() - startTotal < timeoutMs) {
      try {
        const elements = await this.findByName(dialogName);
        if (elements.length > 0) {
          const elapsedMs = Date.now() - startTotal;
          this.activeDialogName = dialogName;
          this.dialogElement = elements[0];
          logger.info(`[PERF] Dialog "${dialogName}" found in ${elapsedMs}ms`);
          return elements[0];
        }
      } catch (err: any) {
        logger.info(`  Search attempt error: ${err.message?.split('\n')[0] || 'unknown'}`);
      }
      await new Promise<void>(r => setTimeout(r, 2000));
      logger.info(`  Polling for dialog "${dialogName}"...`);
    }

    throw new Error(`Dialog "${dialogName}" not found within ${timeoutMs}ms`);
  }

  /**
   * Find and click a button inside a native TA2000 dialog.
   *
   * Reuses the cached dialog element from getGenericDialog() if available,
   * then searches for the button within the dialog's UIA subtree to avoid
   * matching identically-named buttons in other windows.
   *
   * @param linkText - exact UIA Name of the button (e.g. "Add Account", "Close")
   * @param currentDialog - exact UIA Name of the dialog containing the button
   * @throws if the button is not found within 90s
   */
  async clickOnButton(linkText: string, currentDialog: string) {
    logger.info(`Clicking button: "${linkText}" in dialog: "${currentDialog}"`);
    const startTotal = Date.now();
    const timeoutMs = 90000;

    let dialogElem = this.dialogElement;
    if (!dialogElem || this.activeDialogName !== currentDialog) {
      const dialogs = await this.findByName(currentDialog);
      if (dialogs.length > 0) dialogElem = dialogs[0];
    }

    while (Date.now() - startTotal < timeoutMs) {
      try {
        const elements = dialogElem
          ? await this.findChildByName(dialogElem, linkText)
          : await this.findByName(linkText);

        if (elements.length > 0) {
          const findElapsedMs = Date.now() - startTotal;
          logger.info(`[PERF] Button "${linkText}" found in ${findElapsedMs}ms`);

          await new Promise<void>(r => setTimeout(r, 500));

          try {
            await this.clickById(elements[0]);
          } catch (err: any) {
            if (
              err.message && (
                err.message.includes('unknown error') ||
                err.message.includes("wasn't found") ||
                err.message.includes('element not found') ||
                err.message.includes('no such element') ||
                err.message.includes('stale')
              )
            ) {
              logger.warn(`Post-click: ${err.message.split('\n')[0]}`);
            } else {
              throw err;
            }
          }

          await new Promise<void>(r => setTimeout(r, 1000));
          logger.info(`Button "${linkText}" clicked`);
          return;
        }
      } catch (err: any) {
        logger.info(`  Search attempt error: ${err.message?.split('\n')[0] || 'unknown'}`);
      }
      await new Promise<void>(r => setTimeout(r, 1000));
    }

    throw new Error(`Button "${linkText}" not found in dialog "${currentDialog}"`);
  }
}

export default TA2000DesktopPage;
