import { directoryHtml } from './contact-directory.mjs';

const links = document.querySelectorAll('[data-contact-download]');
const status = document.getElementById('contact-download-status');
let exporting = false;

for (const link of links) link.addEventListener('click', async event => {
  event.preventDefault();
  if (exporting) return;
  exporting = true;
  status.textContent = 'Preparing your contact directory…';
  try {
    const response = await fetch(link.href, {cache:'no-store'});
    if (!response.ok) throw new Error('Contact data is unavailable.');
    const records = await response.json();
    if (!Array.isArray(records)) throw new Error('Contact data could not be read.');
    const url = URL.createObjectURL(new Blob([directoryHtml(records)], {type:'text/html;charset=utf-8'}));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'Scout_SME_Contact_Directory.html';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = 'Download ready. Open the HTML file in your browser.';
  } catch {
    status.textContent = 'The directory could not be downloaded. Try again or use the CSV link.';
  } finally {
    exporting = false;
  }
});
