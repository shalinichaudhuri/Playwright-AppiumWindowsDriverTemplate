/**
 * Example step definitions — demonstrates how steps delegate to a page object.
 * Replace with steps for your own application.
 * @module steps/example
 */
import { When, Then } from '@cucumber/cucumber';
import { ICustomWorld } from '../../support/custom-world';
import { ExampleWorkspacePage } from '../../pages/example/exampleWorkspace.page';

When('User switches to the example tab {string}', { timeout: 60000 }, async function (this: ICustomWorld, title: string) {
  const tab = await new ExampleWorkspacePage(this.page!).waitForTab(this.context!, title);
  this.page = tab;
  (global as any).page = tab;
});

Then('User verifies the example screen is loaded', { timeout: 30000 }, async function (this: ICustomWorld) {
  await new ExampleWorkspacePage(this.page!).verifyLoaded();
  const image = await this.page!.screenshot().catch(() => null);
  if (image) this.attach(image, 'image/png');
});
