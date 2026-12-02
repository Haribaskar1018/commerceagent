// Resolve the project ID from the API key so we don't have to ask for it.
import 'node:process';

const key = process.env.BROWSERBASE_API_KEY;
if (!key) {
  console.error('Missing BROWSERBASE_API_KEY');
  process.exit(1);
}

const response = await fetch('https://api.browserbase.com/v1/projects', {
  headers: { 'X-BB-API-Key': key },
});

console.log('HTTP', response.status);

const body = await response.text();
try {
  const parsed = JSON.parse(body);
  const projects = Array.isArray(parsed) ? parsed : (parsed.projects ?? []);
  console.log(
    JSON.stringify(
      projects.map((p) => ({ id: p.id, name: p.name, createdAt: p.createdAt })),
      null,
      2,
    ),
  );
} catch {
  console.log(body.slice(0, 500));
}
