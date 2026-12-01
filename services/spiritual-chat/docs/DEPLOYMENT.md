# Deployment and activation

## Published architecture · 2 December 2026

GitHub Pages serves the frontend at the existing foundation website’s `ask-swamiji/` path. AWS CloudFormation stack `bhaja-govindam-chat` in `ap-southeast-2` serves the chat API through a Lambda function URL, with DynamoDB enforcing a shared limit of 200 accepted questions per UTC day and CloudWatch retaining error logs for 14 days. The Lambda function uses the account’s shared concurrency; a reserved allocation was rejected by the account’s small quota and removed.

The existing managed Bedrock knowledge base `TNLV8KLKID` and model `mistral.devstral-2-123b` are reused. The app retrieves book passages before every model response and intentionally omits vector-only retrieval configuration. No existing knowledge-base resources were modified.

## Permissions applied with explicit user approval

The AWS Console was used to attach `BhajaGovindamChatDeployment` to `Sai-user` and create `bhaja-govindam-chat-runtime`, trusted only by Lambda. Its inline `BhajaGovindamBookRuntime` policy allows the book retrieval, Devstral invocation, request-counter update and app log writes. Sai-user can pass that role to Lambda; the deployment grant does not allow creating or editing IAM roles.

The exact approved documents are in `infra/sai-user-deployment-policy.json`, `infra/runtime-policy.json`, and `infra/runtime-trust-policy.json`. Management permissions are scoped to this stack, function, counter table and log group. Neither browser code nor the Git repository contains AWS access keys.

## Redeploy backend changes

From this standalone project folder:

```sh
python infra/deploy.py
```

Use `--profile NAME` for an authorized alternative profile. The script builds the CloudFormation template from `server/app.py`, creates or updates the stack, waits for completion, then writes the public API origin into `public/config.js`. The runtime role must already exist. It is provisioned separately to keep IAM administration out of Sai-user’s deployment permissions.

In the foundation repository, run the helper from `services/spiritual-chat/`; that copy updates `src/ask-swamiji/config.js`. Rebuild and publish using the existing `Publish website` workflow after any frontend change.

To generate a fresh template without deployment:

```sh
python infra/deploy.py --write-template
```

If the stack is in `ROLLBACK_COMPLETE`, inspect its events and remove only that failed app stack before retrying. The original knowledge base is outside this stack.

## Access and usage

The API URL is public by design. CORS allows `https://unknown-g.github.io`; CORS is not visitor authentication. The shared daily budget is atomic across Lambda instances; the per-IP burst limiter is best-effort within a warm instance. Public visitors can consume the shared allowance. Expected charges are usage-based Bedrock, Lambda, DynamoDB and logging charges; the question cap is not a monetary budget.

Conversations are saved locally in the visitor’s browser, with local search, export and deletion. The application does not use a server conversation database or explicitly log questions. The browser sends the last three complete exchanges with a follow-up question to AWS. Account-level service logging settings are separate. Source excerpts come from retrieved book passages; original document URLs are not published.

Local preview uses its own same-origin backend and your normal boto3 credential profile. Deployment uses an execution role. Do not paste access keys into chat or put them in frontend configuration.
