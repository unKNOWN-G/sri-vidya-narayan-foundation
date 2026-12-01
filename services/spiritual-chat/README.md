# Talk to Swamiji · Bhaja Govindam

A finished, responsive landing page and separate spiritual chat. The server retrieves passages from the existing AWS Bedrock knowledge base, then calls Devstral once with those passages. Answers render Markdown safely and show expandable source excerpts. Conversations stay in the current browser tab and are sent to AWS when asking a question; the app does not store conversation transcripts.

## Project layout

- `public/`: deployable GitHub Pages frontend, local fonts, reviewed foundation photograph and vendored Markdown parser.
- `server/app.py`: shared local server and Lambda backend; credentials use the normal boto3 chain locally and an execution role on AWS.
- `infra/deploy.py`: creates/updates the complete backend and writes the public API address into frontend configuration after success.
- `infra/cloudformation.json`: generated, ready-to-upload CloudFormation stack.
- `tests/`: input, grounding, history, error, CORS and rate-limit checks.
- `docs/DEPLOYMENT.md`: exact activation steps and current deployment limitation.

## Local preview

Use Python 3.12 or later with `pip install -r requirements.txt`, then:

```sh
python server/app.py --port 8890
```

Open `http://127.0.0.1:8890`. Boto3 uses your existing AWS profile; no access keys are placed in the frontend. Use `AWS_PROFILE=profile-name` if needed. The included defaults are region `ap-southeast-2`, knowledge base `TNLV8KLKID`, and model `mistral.devstral-2-123b`.

```sh
python -m unittest discover -s tests
python infra/deploy.py --write-template
```

## Hosting

The frontend is published under the existing foundation website at `ask-swamiji/`. `public/config.js` holds only the API origin. The GitHub Pages copy sets `deployed: true` to show an honest unavailable state until the API is configured; local preview uses a same-origin backend.

The backend stack uses a separately provisioned execution role limited to this knowledge base and model and creates a Lambda function URL, CloudWatch logs retained for 14 days, and an atomic DynamoDB request budget. The public API defaults to 200 accepted questions per UTC day using the account’s shared Lambda concurrency. CORS allows the GitHub Pages origin; it is not an authentication mechanism. The daily budget is shared across all instances. The per-IP burst limiter is best-effort per warm instance. Public visitors do not need AWS credentials. Use a visitor authentication layer before widening use if individual access control is needed.

See [deployment instructions](docs/DEPLOYMENT.md).

## Grounding and limitations

Every turn retrieves fresh book passages. Up to three previous question/answer exchanges help resolve follow-ups. The model is instructed to avoid unsupported claims and distinguish AI reflections from Swamiji’s own words. Retrieval and instruction grounding reduce unsupported answers; they do not guarantee factual correctness. Passage numbers identify retrieved excerpts, not verified sentence-level citations. No document download links are exposed, as the source PDF’s publication permissions were not independently established.

Photo: foundation-supplied photograph reused from the existing tribute website. Fonts and Markdown parser licenses are included beside their assets. No invented quotations, testimonials or biographical claims are used.

Implementation references: [AWS Retrieve](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_agent-runtime_Retrieve.html), [Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html), and [Lambda function URL permissions](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html).
