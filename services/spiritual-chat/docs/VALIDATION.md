# Validation · 2 December 2026

- Foundation content validation passed for all 66 JSON files and public references; the site builds 1,592 files.
- Foundation test suite: 37 passed, one skipped.
- Dedicated backend suite: six passed (input boundaries, empty retrieval, grounding/history, throttling, Lambda/CORS contract, upstream error redaction).
- Browser formatting/security fixture: four passed (Markdown heading/bold/list output, executable HTML stripping, unsafe URL removal, untrusted attribute removal).
- Local browser: real Bedrock question and follow-up returned formatted answers and expandable source passages.
- Desktop and 390px layouts reviewed; chat had no horizontal overflow. Foundation masthead link reviewed at phone size.
- AWS CloudFormation deployment completed. A real public endpoint request returned HTTP 200, four source excerpts and the expected GitHub origin in the CORS response.
- The runtime role and user deployment policy were applied through the AWS Console after explicit user approval.

The per-day budget is 200 questions. Lambda uses shared account concurrency because the account rejected a reserved allocation. No AWS keys are published in code or configuration.
