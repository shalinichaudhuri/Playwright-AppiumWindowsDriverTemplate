/**
 * Example page object — demonstrates the page-object pattern used by this template.
 * Copy this file for each application screen / micro UI you automate and replace the
 * placeholder selectors, titles and frame names with real ones.
 * @module pages/example/exampleWorkspace
 */
import { expect, type Page, type BrowserContext, type FrameLocator } from '@playwright/test';
import logger from '../../utils/logger';

export class ExampleWorkspacePage {
  constructor(private readonly page: Page) {}

  /** Placeholder: content frame of the workspace (replace the frame selector). */
  private get contentFrame(): FrameLocator {
    return this.page.frameLocator('iframe[title="EXAMPLE_FRAME_TITLE"]');
  }

  /** Click the "Done" button of the workspace (placeholder selector). */
  async clickDone() {
    logger.info('Clicking Done...');
    await this.page.locator('[data-testid="EXAMPLE_DONE_BUTTON"]').click({ timeout: 30000 });
  }

  /** Open the "Change Configuration" dialog (placeholder selector). */
  async clickChangeConfiguration() {
    logger.info('Opening Change Configuration...');
    await this.page.locator('[data-testid="EXAMPLE_CHANGE_CONFIG"]').click({ timeout: 30000 });
  }

  /**
   * Poll the browser context for a tab whose title matches. Useful for micro UIs
   * opened by TaHub in a new tab.
   */
  async waitForTab(context: BrowserContext, title: string, timeoutMs = 30000): Promise<Page> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      for (const p of context.pages()) {
        if (p.isClosed()) continue;
        if ((await p.title().catch(() => '')) === title) return p;
      }
      await new Promise<void>(r => setTimeout(r, 500));
    }
    throw new Error(`Tab "${title}" did not open within ${timeoutMs}ms`);
  }

  /** Verify the example screen is loaded (placeholder assertions). */
  async verifyLoaded() {
    await expect(this.contentFrame.locator('h1')).toBeVisible({ timeout: 30000 });
    await expect(this.contentFrame.getByRole('button', { name: 'Close' })).toBeVisible();
  }
}
