/**
 * Shared utility functions — browser selection, process kill, registry update,
 * Jira Xray export, date formatting, and UI helpers.
 * @author Template
 * @module common-utils
 */
import * as fs from 'fs';
import {
  expect,
  request,
  type Page,
  firefox,
  webkit,
  chromium,
  Browser,
} from '@playwright/test';
import { Root } from '../models/root';
import { RootObject } from '../models/rootobject';
import { Argument } from '../models/argument';
import { Element } from '../models/element';
import { Row } from '../models/row';
import { Tag } from '../models/tag';
import moment from 'moment';
import { exec, execFile, spawnSync } from 'child_process';
import { ChromeProfilePath, PortNumber, TaHubFilePath, config, ChromeRegistryFilePath } from './config';
import path from 'path';

export class CommonUtils {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async selectBtn(buttonName: string) {
    await this.page?.waitForTimeout(3000);
    await this.page
      ?.locator(
        '//button[contains(text(),"' +
        buttonName +
        '")] | //div[contains(text(),"' +
        buttonName +
        '")]',
      )
      .nth(0)
      .click({ timeout: 6000 });
    console.log(buttonName + ' is selected');
    await this.page?.waitForTimeout(6000);
  }
  async selectBtnOnConfirmationDialog(buttonName: string) {
    await this.page
      ?.locator(
        '//app-dialog[contains(@id,"dialog")]//button[contains(text(),"' +
        buttonName +
        '")]',
      )
      .click();
    console.log(buttonName + ' on the confirmation dialog is selected');
    await this.page?.waitForTimeout(10000);
  }
  async verifyMsgOnDialog(message: string) {
    await this.page
      ?.locator(
        '//app-dialog[contains(@id,"dialog")]//*[contains(text(),"' +
        message +
        '")]',
      )
      .click();
    console.log(message + ' on the confirmation dialog is displayed');
    await this.page?.waitForTimeout(10000);
  }
  async selectOptionUnderGroup(optionName: string, groupName: string) {
    await this.page
      ?.locator(
        "//*[contains(text(),'" +
        groupName +
        "')]/../following-sibling::*//*[contains(text(),'" +
        optionName +
        "')]",
      )
      .click({ timeout: 3000 });
    console.log(optionName + ' is clicked under ' + groupName);
    await this.page?.waitForTimeout(3000);
  }
  //isEnabled value should be "enabled" or "disabled"
  async verifyIsBtnEnabled(buttonName: string, isEnabled: string) {
    await this.page
      ?.locator('//button[contains(text(),"' + buttonName + '")]')
      .scrollIntoViewIfNeeded();
    if (isEnabled === 'enabled')
      expect(
        await this.page
          ?.locator('//button[contains(text(),"' + buttonName + '")]')
          .isEditable(),
      );
    else
      expect(
        await this.page
          ?.locator('//button[contains(text(),"' + buttonName + '")]')
          .isEditable(),
      ).not;
  }
  //isEnabled value should be "enabled" or "disabled". This is to verify when there are multiple button that contains same text
  async verifyIsBtnEnabledUnderSection(
    btnName: string,
    sectionName: string,
    isEnabled: string,
  ) {
    await this.page
      ?.locator(
        '//app-card-title//*[contains(text(),"' +
        sectionName +
        '")]//..//following-sibling::app-card-content//app-button[@label="' +
        btnName +
        '"]',
      )
      .scrollIntoViewIfNeeded();
    if (isEnabled === 'enabled')
      expect(
        await this.page
          ?.locator(
            '//app-card-title//*[contains(text(),"' +
            sectionName +
            '")]//..//following-sibling::app-card-content//app-button[@label="' +
            btnName +
            '"]',
          )
          .isEditable(),
      );
    else {
      expect(
        await this.page
          ?.locator(
            '//app-card-title//*[contains(text(),"' +
            sectionName +
            '")]//..//following-sibling::app-card-content//app-button[@label="' +
            btnName +
            '"]',
          )
          .isEditable(),
      ).not;
    }
  }
  //isChecked value should be "checked" or "unchecked"
  async verifyCBoxIsChecked(loc: string, isChecked: string) {
    var receivedStataus = await this.page
      ?.locator(loc)
      .getAttribute('aria-checked');
    if (isChecked == 'checked' && receivedStataus == 'true') return true;
    else if (isChecked == 'unchecked' && receivedStataus == 'false')
      return true;
    else return false;
  }
  //checkFlag should be checked or unchecked
  async checkunccheckElement(locatorStr: string, checkFlag: string) {
    var isChecked = await this.page
      ?.locator(locatorStr)
      .getAttribute('aria-checked');
    if (isChecked === 'false' && checkFlag === 'checked') {
      await this.page?.locator(locatorStr).click();
    }
    if (isChecked === 'true' && checkFlag === 'unchecked') {
      await this.page?.locator(locatorStr).click();
    }
  }
  async getformattedDate(date: string) {
    let derivedDate: string;

    switch (date) {
      case 'currentdate': {
        derivedDate = moment().format('MM/DD/YYYY');
        break;
      }
      case 'currentdate+1': {
        derivedDate = moment().add(1, 'days').format('MM/DD/YYYY');
        break;
      }
      case 'currentdate-1': {
        derivedDate = moment().subtract(1, 'days').format('MM/DD/YYYY');
        break;
      }
      default: {
        console.log('Date should be either of the above formats');
        break;
      }
    }
    //format the derivedDate
    console.log(derivedDate!);
    return derivedDate!;
  }
}
export async function killprocesses() {
  if (config.browser == 'TAHub') {
    spawnSync('taskkill /F /IM TaHubMessageService.exe', [], {
      shell: true,
      stdio: 'inherit',
    });
    spawnSync('taskkill /F /IM vm.exe', [], { shell: true, stdio: 'inherit' });
    spawnSync('taskkill /F /IM TaGui2.exe', [], {
      shell: true,
      stdio: 'inherit',
    });
    spawnSync('taskkill /F /IM TaLogon.exe', [], {
      shell: true,
      stdio: 'inherit',
    });
    spawnSync('taskkill /F /IM TACEFWIN.exe', [], {
      shell: true,
      stdio: 'inherit',
    });
    spawnSync('taskkill /F /IM TaHub.exe', [], {
      shell: true,
      stdio: 'inherit',
    });
  }
}
export async function selectSystem(browser: Browser) {
  switch (config.browser) {
    case 'firefox':
      browser = await firefox.launch(config.browserOptions);
      break;

    case 'webkit':
      browser = await webkit.launch(config.browserOptions);
      break;

    case 'TAHub':
      //launch edge
      if (config.default == 'msedge') {
        exec(
          'start msedge --start-maximized --remote-debugging-port=' + PortNumber.PORT,
          (err, outs) => {
            if (err) {
              console.error(`Error executing the edge  browser: ${err}`);
            }
            console.log(outs);
          },
        );
        await new Promise((r) => setTimeout(r, 10000));
      } else {
        //update chrome registry 
        await updateRegistryFromFile(ChromeRegistryFilePath.CHROME_REG_FILE_PATH);
        await new Promise((r) => setTimeout(r, 5000)); //sleep version in ja to update chrome registry

        //launch chrome
        // exec("cd C:\\Program Files (x86)\\DST\\TaHub" + " && TALaunch.exe --start-maximized --remote-debugging-port=9222", (outs) => {
        exec(
          'chrome.exe --start-maximized --remote-debugging-port=' + PortNumber.PORT + ' --user-data-dir=' + ChromeProfilePath.FILE_PATH,
          (outs) => {
            console.log(outs);
          },
        );
      }
      await new Promise((r) => setTimeout(r, 10000)); //sleep version in ja to launch the chrome
      //launch the Exe
      execFile(TaHubFilePath.FILE_PATH, [], (error, stdout) => {
        if (error) {
          console.error(`Error executing the .exe file: ${error}`);
        }
        console.log(stdout);
      });
      await new Promise((r) => setTimeout(r, 10000));
      browser = await chromium.connectOverCDP('http://localhost:' + PortNumber.PORT);
      break;

    case 'msedge':
      browser = await chromium.launch(config.browserOptionsEdge);
      break;

    default:
      browser = await chromium.launch(config.browserOptionsChrome);
  }
  return browser;
}


export async function importJSONResultsToJiraXray() {
  //await updateExecutionKey();
  await new Promise((r) => setTimeout(r, 10000));
  const context = await request.newContext({});

  const clientId = process.env.XRAY_CLIENT_ID;
  const clientSecret = process.env.XRAY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('XRAY_CLIENT_ID and XRAY_CLIENT_SECRET must be set in .env or CI secrets');
  }

  // Step 1: Authenticate with Xray Cloud to get Bearer token
  const authResponse = await context.post(
    'https://xray.cloud.getxray.app/api/v1/authenticate',
    {
      headers: {
        'Content-Type': 'application/json',
      },
      data: {
        client_id: clientId,
        client_secret: clientSecret,
      },
    },
  );
  expect(authResponse.ok()).toBeTruthy();
  const token: string = await authResponse.json(); // Xray returns raw JWT string

  // Step 2: Import cucumber results using the Bearer token
  const reportJson = fs.readFileSync('./reports/cucumber-report.json', 'utf8');
  const apiResponse = await context.post(
    'https://xray.cloud.getxray.app/api/v2/import/execution/cucumber',
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      data: reportJson,
    },
  );
  const responseBody = await apiResponse.json();
  console.log(responseBody);
  expect(apiResponse.ok()).toBeTruthy();
}

export function updateExecutionKey() {
  const path = './reports/cucumber-report.json';
  fs.readFile(path, 'utf8', (error, data) => {
    if (error) {
      console.log(error);
      return;
    }
    if (!data || data.trim() === '') {
      console.log('cucumber-report.json is empty — skipping execution key update');
      return;
    }
    var data_parsed = JSON.parse(data) as Root;
    for (let i = 0; i < data_parsed.length; i++) {
      let root_obj = data_parsed[i] as RootObject;
      let element_obj: any;
      let preReq: any = null;
      for (let j = 0; j < root_obj['elements'].length; j++) {
        element_obj = root_obj['elements'][j] as Element;
        let step_obj = element_obj.steps;
        if (step_obj[1].name === 'User has X-Ray Test Case Id') {
          preReq = step_obj[1];
        }
        if (preReq != null) {
          let arg_obj = preReq['arguments'][0] as Argument;
          let row_obj = arg_obj.rows as Row[];
          for (let k = 0; k < row_obj.length; k++) {
            let cell_value = row_obj[k]['cells'][0];
            if (cell_value.includes('TUI')) {
              let tag_obj = element_obj['tags'] as Tag[];
              let new_tag_obj = new Tag();
              new_tag_obj['name'] = '@' + cell_value;
              new_tag_obj['line'] = 3;
              tag_obj.push(new_tag_obj);
            }
          }
        }
      }
      let outer_tag_obj = root_obj['tags'] as Tag[];
      let new_out_tag_obj = new Tag();
      new_out_tag_obj['name'] = '@' + process.env.ExecutionKey;
      new_out_tag_obj['line'] = 2;
      outer_tag_obj.push(new_out_tag_obj);
    }
    fs.writeFile(path, JSON.stringify(data_parsed, null, 2), (error) => {
      if (error) {
        console.log('An error has occurred ', error);
        return;
      }
      console.log('File has been written successfully');
    });
  });
}
export async function printMapValue(mapVariable: Map<string, string>) {
  mapVariable.forEach((value, key) => {
    console.log(` ${key} : ${value}`);
  })
}
export async function updateRegistryFromFile(pathForChromeRegistryFile:string) {
  const regFilePath = path.resolve("",pathForChromeRegistryFile);
  console.log('Registry File path is '+regFilePath)
  if (fs.existsSync(regFilePath)) {
  console.log('Registry File exists');
  } else {
  console.log('Registry File does not exist');
  }

  exec(`reg import "${regFilePath}"`, (error, stdout, stderr) => {
    console.log('stdout:', stdout);
    console.log('stderr:', stderr);
    if (error) {
      console.log('error:', error.message);
    }
  });

}