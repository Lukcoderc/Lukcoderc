// Zeichnet die Beiträge der letzten 31 Tage als SVG (ohne fremden Server).
// Braucht die Umgebungsvariablen GITHUB_TOKEN und GITHUB_USER.
import { writeFileSync } from "node:fs";

const { GITHUB_TOKEN, GITHUB_USER } = process.env;
const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, "User-Agent": "activity-graph" },
  body: JSON.stringify({ query, variables: { login: GITHUB_USER } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json));

const days = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .slice(-31);

const W = 900, H = 300, L = 55, R = 20, T = 55, B = 45;
const max = Math.max(4, Math.ceil(Math.max(...days.map((d) => d.contributionCount)) / 4) * 4);
const x = (i) => L + (i * (W - L - R)) / (days.length - 1);
const y = (v) => H - B - (v * (H - T - B)) / max;
const pts = days.map((d, i) => [x(i), y(d.contributionCount)]);

// weiche Kurve; waagrechte Tangenten, damit sie nie unter null rutscht
const line = pts.reduce((path, [px, py], i) => {
  if (i === 0) return `M${px},${py}`;
  const [qx, qy] = pts[i - 1];
  const mx = (qx + px) / 2;
  return `${path} C${mx},${qy} ${mx},${py} ${px},${py}`;
}, "");
const area = `${line} L${x(days.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;

const grid = [0, 1, 2, 3, 4].map((k) => {
  const v = (max * k) / 4;
  return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#5080c3" stroke-opacity=".18"/>
<text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
}).join("\n");

const labels = days.map((d, i) =>
  `<text x="${x(i)}" y="${H - B + 20}" text-anchor="middle">${Number(d.date.slice(8))}</text>`
).join("\n");

const dots = pts.map(([px, py], i) =>
  `<circle cx="${px}" cy="${py}" r="3.5" fill="#c9d1d9" stroke="#5080c3"><title>${days[i].date}: ${days[i].contributionCount}</title></circle>`
).join("\n");

writeFileSync("activity-graph.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Segoe UI, Ubuntu, sans-serif" font-size="11" fill="#5080c3">
<style>.l{stroke-dasharray:3000;stroke-dashoffset:3000;animation:d 2.5s ease forwards}@keyframes d{to{stroke-dashoffset:0}}</style>
<text x="${W / 2}" y="28" text-anchor="middle" font-size="18" font-weight="600">Aktivität der letzten 31 Tage</text>
${grid}
${labels}
<path d="${area}" fill="#5080c3" fill-opacity=".2"/>
<path class="l" d="${line}" fill="none" stroke="#5080c3" stroke-width="2.5"/>
${dots}
</svg>
`);
