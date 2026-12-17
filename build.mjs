import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const {GITHUB_SHA: sha, GITHUB_REPOSITORY: repo} = process.env;
const gh = (...args) => execFileSync('gh', args, {encoding:'utf8'}).trim();
const releases = JSON.parse(gh('api', 'repos/'+repo+'/releases?per_page=100'));
const last = releases.find(r => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name));
let version = 'v1.0.0';
if (last) {
  const [major,minor,patch] = last.tag_name.slice(1).split('.');
  version = last.target_commitish === sha ? last.tag_name : 'v'+major+'.'+minor+'.'+(+patch+1);
}
const html = readFileSync('index.html','utf8');
if (!html.includes('</header>') || !html.includes('</html>')) throw Error('Missing page layout');
const badge = '<span class="version" aria-label="当前版本 '+version+'">'+version+'</span>';
const headerStyles = `
header {display:flex;align-items:center;gap:22px}
header nav {margin-left:auto;gap:22px}
header nav a:hover {color:#06685f}
header .version {display:inline-flex;align-items:center;white-space:nowrap;font:600 13px/1.5 ui-monospace,monospace;color:#08665e;background:#dcece9;padding:3px 10px;border-radius:20px}
@media(max-width:740px),(max-width:960px) and (pointer:coarse) and (orientation:landscape){
  header {justify-content:space-between;gap:8px;height:auto;padding-block:16px}
  header b {font-size:clamp(15px,4.6vw,19px)}
  header nav {display:none}
  header .version {margin-left:auto;padding:3px 8px}
}
`;
const refresh = `<script>
(() => {
  const current = '${version}';
  let busy = false;
  async function check() {
    if (busy || document.hidden || !/^https?:$/.test(location.protocol)) return;
    busy = true;
    try {
      const res = await fetch('./version.json?t='+Date.now(), {cache:'no-store'});
      if (!res.ok) return;
      const {version} = await res.json();
      if (!/^v\\d+\\.\\d+\\.\\d+$/.test(version) || version.localeCompare(current,'en',{numeric:true}) <= 0) return;
      const url = new URL(location.href);
      if (url.searchParams.get('v') === version) return;
      url.searchParams.set('v',version);
      location.replace(url.href);
    } catch {} finally { busy = false; }
  }
  addEventListener('pageshow',check);
  document.addEventListener('visibilitychange',check);
  setInterval(check, 60000);
})();
</script>`;
mkdirSync('_site',{recursive:true});
writeFileSync('_site/index.html', html.replace('</style>',headerStyles+'</style>').replace('</header>',badge+'</header>').replace('</html>',refresh+'</html>'));
writeFileSync('_site/version.json',JSON.stringify({version,sha}));
if (last?.tag_name !== version) {
  gh('release','create',version,'--target',sha,'--title',version,'--generate-notes');
}
console.log('Publishing',version,sha);
