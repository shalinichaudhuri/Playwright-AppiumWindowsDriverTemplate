---
name: upload-jira-tests
description: Upload Cucumber feature file scenarios as Xray Test issues in JIRA (project PROJ), then add the @PROJ-<number> tag back to each scenario in the feature file. Skip "Initial Set up" and "Logout from TaHub" scenarios. Use at the start of any test case upload session. Pass the feature file path as the argument (e.g. /upload-jira-tests features/web/Sample.feature).
allowed-tools: mcp__atlassian__jira_create_issue mcp__atlassian__jira_get_issue mcp__atlassian__jira_get_project_issue_types mcp__atlassian__jira_get_create_fields mcp__atlassian__jira_update_issue Read Edit
---

# Upload Feature File Scenarios to JIRA as Xray Tests

Upload all test scenarios from a Cucumber feature file to JIRA as **Xray Test** issues, then write the assigned `@PROJ-<number>` tag back into the feature file. Replace `PROJ` with your JIRA project key and `<COMPONENT>` with your component name (JIRA base URL: `https://example.invalid`).

## Steps

1. **Read** the feature file passed as the argument (or ask the user which file to use if none given).

2. **Ask the user for a reference ticket** before creating any issues:
   > "Please provide a reference JIRA ticket key (e.g. PROJ-123) so I can copy its labels, components and any other fields to the new test cases. Type 'skip' to use only the default labels."

3. **If a reference ticket is provided**: fetch it with `mcp__atlassian__jira_get_issue` (fields: `labels,components`) and note all labels and the component name.

4. **Discover the Test Type field ID** - call `mcp__atlassian__jira_get_create_fields` for project PROJ, issue type Test. Find the field whose name is `"Test Type"` and note its field ID (e.g. `customfield_XXXXX`).

5. **Identify** all scenarios in the feature file, skipping `Initial Set up` and `Logout from TaHub`.

6. **Create JIRA issues in parallel** - all `mcp__atlassian__jira_create_issue` calls in a single message:
   - Project: **PROJ**, issue type: **Test** (Xray)
   - Labels: `automation` + feature-level tag (e.g. `samplefeature`) + all labels from reference ticket
   - Components: from reference ticket (pass via `components` parameter)
   - **Test Type:** set the discovered Test Type field to `{ "value": "Cucumber" }` - never Manual
   - Description: see format below

7. **Record the mapping** TC-tag -> PROJ key returned.

8. **Update the feature file** - append `@PROJ-<number>` to each scenario's existing tag line (do NOT add a new line).

## Description format

Use real newlines in the JSON `description` field - do NOT use `\n` literals:

```
**Feature:** <feature name>
**Tag:** @<TC-tag>

**Scenario: <scenario name>**

{code}
Given/When/Then steps copied verbatim from the feature file
{code}
```

## Rules

- **Skip** `Initial Set up` and `Logout from TaHub` scenarios
- Always set Test Type = Cucumber - never leave it as Manual
- Always append `@PROJ-<number>` to the existing tag line, never add a new line
- Always ask for a reference ticket - do not skip this step

## Example

```
/upload-jira-tests features/web/Sample.feature

-> Ask user: "Please provide a reference JIRA ticket key..."
<- User: "PROJ-123"
-> Fetch PROJ-123 -> labels: [label-a, label-b], component: <COMPONENT>
-> get_create_fields -> Test Type field ID: customfield_XXXXX
-> Read feature file -> 10 scenarios found
-> Create 10 Test issues in parallel with full labels + component + customfield_XXXXX: {value: Cucumber}
<- PROJ-124 ... PROJ-133 returned
-> Edit feature file: @TC-SAMPLE-1 -> @TC-SAMPLE-1 @PROJ-124, etc.
Report: 10 issues created and tags added to feature file.
```

## Reference

- Project: **PROJ**
- Issue type name: **Test** (Xray)
