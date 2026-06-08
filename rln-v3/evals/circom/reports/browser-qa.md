# Browser QA

Target: `http://localhost:4184/`

Verifier shown in UI:

```text
real-rln-v3-circom-groth16 | root 980096821097066486...
```

Manual browser actions:

1. Opened the app in the in-app Browser.
2. Confirmed the UI rendered:
   - `Reset`;
   - `Run Scenario`;
   - `Profile` selector with Ada, Grace, Linus, and Mallory;
   - `Epoch`;
   - `Message`;
   - `Submit Proof`;
   - zeroed counters.
3. Clicked `Run Scenario`.
4. Waited for proof generation and verification to finish.

Observed final UI state:

```json
{
  "accepted": "3",
  "duplicates": "1",
  "rejected": "4",
  "resultIncludesOk": true,
  "resultIncludesUnknownRoot": true,
  "resultIncludesInvalidProof": true,
  "stateIncludesProofVerified": true,
  "title": "RLN V3 Eval",
  "url": "http://localhost:4184/"
}
```

Browser QA verdict: pass.

Screenshot note: the Browser backend timed out twice while running `Page.captureScreenshot`, once for full-page capture and once for viewport capture. No screenshot file was saved.

