@awdlogin @desktop
Feature: AWD portal login dialog (sample)
  Exercise the AWD login flow when a profile with AWD integration is selected

  Scenario: Initial set up
    Given TaHub credentials are read from the environment
    When All browser instances are closed
    And Browser registry is updated and launched
    And TaLaunch exe is started
    And Connect to Browser via CDP
    And User logs in

  Scenario: Launch a workspace with an AWD profile and handle AWD login
    When User select workspace
    And User select System Fund Sponsor "<FUND_SPONSOR>"
    And User select Profile "<AWD_PROFILE>"
    And User click Continue
    Then User verifies AWD TA Portal Login dialog is displayed
    When User dismisses AWD login error dialog
    And User logs into AWD with operator from the environment
    Then User verifies the TaHub page should be loaded

  Scenario: Logout from TaHub
    When User signs out from TaHub
