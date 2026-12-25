/**
 * Appium Windows Driver manager — starts/stops the Appium server, creates Root sessions
 * for native dialog automation (TA2000 and AWD), and manages session lifecycle.
 * @author Template
 * @module drivers/AppiumDriver
 */
import { spawn, ChildProcess } from 'child_process';
import axios from 'axios';
import logger from '../utils/logger';
import http from 'http';
import { AppiumPort } from '../support/config';

const APPIUM_BASE = (port: number) => `http://127.0.0.1:${port}`;

class AppiumDriver {
  private spawnedByUs: boolean;
  private appiumProcess: ChildProcess | null;
  private port: number;
  private currentSession: { sessionId: string } | null;

  constructor() {
    this.spawnedByUs = false;
    this.appiumProcess = null;
    this.port = AppiumPort.PORT;
    this.currentSession = null;
  }

  /**
   * Start the Appium Windows Driver server on the configured port (default 4723, override via APPIUM_PORT env var).
   * Reuses an existing server if already running.
   *
   * Appium inherits the elevation of the parent process — run the test runner as Administrator
   * so that TA2000 native dialogs (#32770, owned by elevated processes) are visible via UIA.
   *
   * Used by:
   *   - Before({ tags: '@desktop or @desktopsample' }) in tahub_steps.ts
   *   - BeforeAll in common-hooks.ts (when ENABLE_DESKTOP_VALIDATION=true)
   */
  async startAppiumServer() {
    try {
      logger.info('Starting Appium Windows Driver server...');

      const alreadyRunning = await this.isServerRunning();
      if (alreadyRunning) {
        logger.info('Appium server already running — reusing existing server');
        this.spawnedByUs = false;
        return true;
      }

      await this.delay(500);

      logger.info(`Launching Appium on port ${this.port}...`);
      this.appiumProcess = spawn('npx', ['appium', '--port', this.port.toString(), '--use-drivers=windows', '--relaxed-security'], {
        shell: true,
        detached: true,
        windowsHide: true,
        stdio: 'ignore',
      });
      this.appiumProcess.unref();
      this.spawnedByUs = true;

      await this.waitForServer(30000);
      logger.info(`Appium Windows Driver server ready on port ${this.port}`);
      return true;
    } catch (error: any) {
      logger.error(`Failed to start Appium server: ${error.message}`);
      throw error;
    }
  }

  /**
   * Check if the Appium server is responding on the configured port.
   * Returns true if GET /status responds, false otherwise.
   *
   * Used internally by startAppiumServer() and waitForServer().
   */
  async isServerRunning() {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${this.port}/status`, (res) => {
          resolve(res.statusCode);
        });
        req.on('error', reject);
        req.setTimeout(2000, () => { req.destroy(); reject(new Error('timeout')); });
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Poll until the Appium server is ready, up to timeoutMs.
   * Throws if the server doesn't respond within the timeout.
   *
   * Used internally by startAppiumServer() after spawning the process.
   */
  async waitForServer(timeoutMs: number) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await this.isServerRunning()) return;
      await this.delay(1000);
    }
    throw new Error(`Appium server did not start within ${timeoutMs}ms`);
  }

  /**
   * Create a Root session attached to the entire desktop via direct HTTP POST.
   * TA2000 dialogs are native Win32 windows (ClassName #32770) visible from Root.
   * Appium must run as Administrator for native dialogs to be visible.
   *
   * Returns a plain { sessionId } object — passed to TA2000Desktop and AWDPortalLogin pages.
   *
   * Used by:
   *   - "User switch to Root window session" step in tahub_steps.ts
   *   - "User verifies TA2000 dialog" step in tahub_steps.ts
   *   - "User clicks on link in dialog" step in tahub_steps.ts
   *   - AWD steps in awdPortalLogin.steps.ts
   */
  async switchToRootSession(): Promise<{ sessionId: string }> {
    logger.info('Creating Appium Windows Root session...');

    if (this.currentSession) {
      await axios.delete(`${APPIUM_BASE(this.port)}/session/${this.currentSession.sessionId}`).catch(() => {});
      this.currentSession = null;
    }

    const res = await axios.post(`${APPIUM_BASE(this.port)}/session`, {
      capabilities: {
        alwaysMatch: {
          platformName: 'Windows',
          'appium:automationName': 'windows',
          'appium:app': 'Root',
        },
      },
    });

    const sessionId: string = res.data.value.sessionId;
    this.currentSession = { sessionId };
    logger.info(`Root session created — id: ${sessionId}`);
    return this.currentSession;
  }

  /**
   * End the current Root session via direct HTTP DELETE.
   *
   * Used by:
   *   - "User ends Root desktop window session" step in tahub_steps.ts
   */
  async endRootSession(session: any) {
    if (!session?.sessionId) {
      logger.warn('No active session to end');
      return;
    }
    try {
      await axios.delete(`${APPIUM_BASE(this.port)}/session/${session.sessionId}`);
      logger.info('Session ended');
    } catch (err: any) {
      if (err.message && (err.message.includes('unknown error') || err.message.includes('invalid session'))) {
        logger.warn('Session ended (server returned error — ignoring)');
      } else {
        throw err;
      }
    }
    this.currentSession = null;
  }

  /**
   * Stop the Appium server and clean up.
   * Deletes the current session and kills the Appium process if we spawned it.
   *
   * Used by:
   *   - AfterAll hook in common-hooks.ts
   */
  async stopAppiumServer() {
    try {
      if (this.currentSession) {
        await axios.delete(`${APPIUM_BASE(this.port)}/session/${this.currentSession.sessionId}`).catch(() => {});
        this.currentSession = null;
      }
      if (!this.spawnedByUs) {
        logger.info('Appium server was pre-existing — leaving it running');
        return;
      }
      
      if (this.appiumProcess && !this.appiumProcess.killed) {
        this.appiumProcess.kill();
        logger.info('Stopping Appium server');
      }
      await this.delay(500);
    } catch (error: any) {
      logger.warn(`Failed to stop Appium server: ${error.message}`);
    }
  }

  /** Simple delay utility. */
  delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default AppiumDriver;
