const publicUrl = value => {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
};

function contactValue(kind, value) {
  const input = String(value || '').trim();
  if (kind === 'email') return /^[\w.!#$%&'*+\-/=^_`{|}~]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(input) ? input : '';
  return /^[+\d .()-]+$/.test(input) && /^\d{8,15}$/.test(input.replace(/\D/g, '')) ? input : '';
}

export function directoryRows(records) {
  return records.map(record => {
    const contacts = [];
    const seen = new Set();
    const extras = Array.isArray(record.contacts) ? record.contacts : [];
    const primary = {email:record.email, phone:record.phone};
    for (const route of [primary, ...extras]) {
      if (!route || typeof route !== 'object') continue;
      for (const kind of ['email', 'phone']) {
        const value = contactValue(kind, route[kind]);
        const source = publicUrl(route === primary ? record[kind + 'SourceUrl'] || record.contactSourceUrl : route.sourceUrl);
        const key = kind === 'email' ? value.toLowerCase() : value.replace(/\D/g, '');
        if (!value || !source || seen.has(key)) continue;
        seen.add(key);
        contacts.push({kind, value, source, label:route === primary ? '' : String(route.label || '')});
      }
    }
    return {
      company:String(record.company || '').trim(),
      location:String(record.location || '').trim(),
      industry:String(record.industry || '').trim(),
      employees:String(record.reportedEmployeeRange || '').trim(),
      website:publicUrl(record.website),
      contacts
    };
  }).filter(row => row.company && row.contacts.length)
    .sort((a,b) => a.company.localeCompare(b.company, 'en', {sensitivity:'base'}));
}

export function directoryHtml(records, exportedOn = new Date()) {
  const rows = directoryRows(records);
  if (!rows.length) throw new Error('No contact records were found.');
  // Keep even HTML-like company names inert inside the embedded JSON.
  const data = JSON.stringify(rows).replace(/</g, '\\u003c');
  const date = new Intl.DateTimeFormat('en-MY', {dateStyle:'long',timeZone:'Asia/Kuala_Lumpur'}).format(exportedOn);
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Scout | SME contact directory</title>
<style>
:root{font:15px/1.55 "Segoe UI",Arial,sans-serif;color:#18283d;background:#f2f5f9}*{box-sizing:border-box}body{margin:0}
main{max-width:1280px;margin:auto;padding:32px clamp(16px,4vw,55px) 64px}
.hero{padding:32px clamp(20px,4vw,45px);border-radius:18px;background:#142b47;color:#fff}
.mark{font-weight:750;font-size:13px;letter-spacing:.18em;color:#9ec2ff}
h1{margin:6px 0;font-size:clamp(27px,5vw,43px);line-height:1.12;letter-spacing:-.04em}
.hero p{margin:9px 0 0;color:#dce8f8}.toolbar{display:flex;align-items:end;flex-wrap:wrap;gap:12px;margin:24px 0 12px}
label{display:grid;gap:4px;flex:1 1 260px;font-weight:650}input,button{font:inherit;border-radius:8px;border:1px solid #b9c8db;background:white;color:inherit;padding:9px 12px}
button{cursor:pointer}button:hover{background:#e8eff9}a{color:#174eae;text-underline-offset:3px;overflow-wrap:anywhere}
:focus-visible{outline:3px solid #346bce;outline-offset:3px}.count{margin:0 0 12px;color:#435872}
.table-wrap{overflow:auto;border:1px solid #cbd6e4;border-radius:12px;background:white}
table{width:100%;border-collapse:collapse;text-align:left;table-layout:fixed}
th{background:#e1eaf7;font-size:13px;color:#203c5e}th,td{padding:13px 14px;vertical-align:top;border-bottom:1px solid #dce5f0;overflow-wrap:anywhere}
th:nth-child(1){width:27%}th:nth-child(2){width:25%}th:nth-child(3){width:48%}
tbody tr:nth-child(even){background:#f6f9fd}tbody tr:last-child td{border-bottom:0}
.meta{display:block;font-size:13px;color:#435872;margin-top:3px}.route{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 10px;margin-bottom:3px}
.source{font-size:12px}.extra{margin-top:5px}summary{font-size:13px;color:#174eae;cursor:pointer}
.empty{padding:20px}.footer-note{color:#435872;font-size:13px}
@media(max-width:600px){table{min-width:650px}.hero{border-radius:12px}main{padding-top:16px}}
@media print{@page{size:landscape;margin:11mm}body{background:white}main{padding:0;max-width:none}.hero{background:white;color:#18283d;padding:0 0 10px}.hero p,.mark{color:#435872}.toolbar{display:none}.table-wrap{overflow:visible;border:0}table{min-width:0}thead{display:table-header-group}tr{break-inside:avoid}th,td{padding:6px 8px;font-size:10pt}a{color:#18283d}}
</style>
<main>
<section class="hero"><div class="mark">SCOUT</div><h1>SME contact directory</h1>
<p>${rows.length} Malaysian SMEs · Exported ${date}</p></section>
<div class="toolbar"><label for="search">Find a contact<input id="search" type="search" placeholder="Search company, location, industry, email or phone"></label>
<button id="print" type="button">Print / Save PDF</button></div>
<p class="count" id="count" aria-live="polite"></p>
<div class="table-wrap"><table aria-label="SME business contacts"><thead><tr><th scope="col">Company</th><th scope="col">Location &amp; industry</th><th scope="col">Business contacts</th></tr></thead><tbody id="rows"></tbody></table></div>
<p class="footer-note">Headcount and contact details are based on public sources. Contact links open your email or phone app.</p>
</main>
<script id="contact-data" type="application/json">${data}</script>
<script>(${renderDirectory.toString()})();</script>
</html>`;
}

function renderDirectory() {
  const list = JSON.parse(document.getElementById('contact-data').textContent);
  const tbody = document.getElementById('rows');
  const search = document.getElementById('search');
  const count = document.getElementById('count');
  const node = (tag, text, name) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (name) element.className = name;
    return element;
  };
  const link = (href, text, name) => {
    const a = node('a', text, name);
    a.href = href;
    return a;
  };
  const route = contact => {
    const line = node('div', '', 'route');
    const href = contact.kind === 'email'
      ? 'mailto:' + contact.value.split('@').map(encodeURIComponent).join('@')
      : 'tel:' + contact.value.replace(/[^+\d]/g, '');
    line.append(link(href, contact.value), link(contact.source, 'Source', 'source'));
    if (contact.label) line.append(node('span', contact.label, 'meta'));
    return line;
  };
  const entries = list.map(item => {
    const tr = node('tr');
    const company = node('td');
    company.append(node('strong', item.company));
    if (item.employees) company.append(node('span', item.employees, 'meta'));
    if (item.website) company.append(link(item.website, 'Website', 'source'));
    const place = node('td', item.location);
    place.append(node('span', item.industry, 'meta'));
    const business = node('td');
    const firstEmail = item.contacts.find(c => c.kind === 'email');
    const firstPhone = item.contacts.find(c => c.kind === 'phone');
    for (const first of [firstEmail, firstPhone]) if (first) business.append(route(first));
    const additional = item.contacts.filter(c => c !== firstEmail && c !== firstPhone);
    if (additional.length) {
      const details = node('details', '', 'extra');
      details.append(node('summary', additional.length + (additional.length === 1 ? ' more contact' : ' more contacts')), ...additional.map(route));
      business.append(details);
    }
    tr.append(company, place, business);
    return {tr, text:[item.company,item.location,item.industry,...item.contacts.flatMap(c => [c.value,c.label])].join(' ').toLowerCase()};
  });
  function filter() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const visible = entries.filter(entry => terms.every(term => entry.text.includes(term)));
    tbody.replaceChildren(...visible.map(entry => entry.tr));
    count.textContent = visible.length + ' of ' + entries.length + ' companies';
    if (!visible.length) {
      const row = node('tr');
      const cell = node('td', 'No contacts match your search.', 'empty');
      cell.colSpan = 3;
      row.append(cell);
      tbody.append(row);
    }
  }
  search.addEventListener('input', filter);
  document.getElementById('print').addEventListener('click', () => window.print());
  filter();
}
