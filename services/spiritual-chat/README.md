# Bhaja Govindam chat backend

The frontend lives in `src/ask-swamiji/` at the repository root. This service contains the backend and deployment resources:

- `server/app.py`: shared local Python preview and AWS Lambda handler.
- `infra/deploy.py`: creates or updates the dedicated CloudFormation stack and writes the endpoint into `src/ask-swamiji/config.js`.
- `infra/cloudformation.json`: generated backend stack; reuses the existing runtime role.
- `infra/*policy.json`: exact approved user deployment, runtime access and Lambda trust documents.
- `tests/test_backend.py`: input, grounding, history, CORS, throttling and error handling checks.
- `tests/browser-checks.html`: formatting/security checks when this repository is served locally; not included in the public build.
- `docs/DEPLOYMENT.md`: deployed architecture, permissions and maintenance.

Use Python 3.12 with `pip install -r requirements.txt`. From this service folder:

```sh
python -m unittest discover -s tests
python infra/deploy.py
```

An authorized alternative AWS profile may be supplied with `--profile NAME`. The dedicated `bhaja-govindam-chat-runtime` role must exist; deployment does not grant Sai-user IAM administration access. AWS credentials stay in the boto3 credential chain or Lambda role.

The original knowledge base `TNLV8KLKID` and Devstral model in `ap-southeast-2` are reused. Each question retrieves book passages before generation. The public endpoint has an atomic shared budget of 200 questions per UTC day. Source excerpts are shown with answers; original document URLs are not exposed. Conversation history is saved in this browser, with local search, export and deletion. The last three complete exchanges are sent to AWS for follow-ups; no server conversation database is used.

For a local full-stack preview, run `python server/app.py --port 8890` from this service folder, then open `http://127.0.0.1:8890`. This serves the frontend from `src/ask-swamiji/` and uses your normal boto3 profile. A static-only local preview does not provide the chat API.

Implementation references: [AWS Retrieve](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_Retrieve.html), [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html), [Lambda function URL permissions](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html).
