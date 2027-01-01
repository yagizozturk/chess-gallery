// Asks the proxy (scripts/screens/proxy.ts) for something: ACTION, with BODY as its JSON.
// The puzzle's solution, or the lesson's, stays in output.answer for the moves to come.
const response = http.post("http://127.0.0.1:56420/__screens/" + ACTION, {
  headers: { "Content-Type": "application/json" },
  body: typeof BODY === "undefined" ? "{}" : BODY,
});
if (!response.ok) throw new Error(ACTION + ": " + response.body);
if (ACTION === "solution" || ACTION === "lesson") output.answer = json(response.body);
