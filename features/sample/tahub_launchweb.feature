@websample
Feature: TaHub web launch (sample)
  As a tester
  I want to launch TaHub via browser remote debugging
  So that I can automate web interactions using Playwright

  Scenario: Initial set up
    Given TaHub credentials are read from the environment
    When All browser instances are closed
    And Browser registry is updated and launched
    And TaLaunch exe is started
    And Connect to Browser via CDP
    And User logs in

  Scenario: Open a workspace and search an account
    When User select workspace
    And User select System Fund Sponsor "<FUND_SPONSOR>"
    And User select Profile "<PROFILE>"
    And User click Continue
    Then User verifies the TaHub page should be loaded
    When User enter Fund "<FUND>"
    And User enter Account "<ACCOUNT>"
    And User clicks Search
    And User click Continue
    # Example micro UI steps (see src/steps/example) - replace with your own
    # And User switches to the example tab "<TAB_TITLE>"
    # Then User verifies the example screen is loaded
    And User clicks Done button in the primary workspace

  Scenario: Logout from TaHub
    When User signs out from TaHub
