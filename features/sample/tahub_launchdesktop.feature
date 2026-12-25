@desktopsample @desktop
Feature: TaHub web + native desktop launch (sample)
  As a tester
  I want to drive TaHub web and native dialogs
  So that I can automate hybrid flows using Playwright and Appium Windows Driver

  Scenario: Initial set up
    Given TaHub credentials are read from the environment
    When All browser instances are closed
    And Browser registry is updated and launched
    And TaLaunch exe is started
    And Connect to Browser via CDP
    And User logs in

  Scenario: Open a workspace and interact with a native dialog
    When User select workspace
    And User select System Fund Sponsor "<FUND_SPONSOR>"
    And User select Profile "<PROFILE>"
    And User click Continue
    And User enter Fund "<FUND>"
    And User enter Account "<ACCOUNT>"
    And User clicks Search
    And User click Continue
    And User switch to Root window session
    And User clicks on Fund "<FUND_CODE>" and Account "<ACCOUNT_KEY>" from grid with action "<ACTION>"
    Then User verifies TA2000 dialog "<DIALOG_NAME>" is opened
    When User clicks on "<BUTTON_NAME>" link in dialog "<DIALOG_NAME>"
    And User ends Root desktop window session
    And User clicks Done button in the primary workspace

  Scenario: Logout from TaHub
    When User signs out from TaHub
