#!/usr/bin/env node
// Noah Studio : les clés (ElevenLabs, Pixabay, Pexels), rangées dans le coffre de l'ordinateur, jamais dans un fichier.
//   node cle.mjs ranger [elevenlabs|pixabay|pexels]   → prend la clé dans le presse-papier, la range, vide le presse-papier. Répond OK / VIDE / PAS_UNE_CLE.
//   node cle.mjs test [service]     → OK si une clé est rangée et acceptée par le service, sinon ABSENTE / REFUSEE.
//   node cle.mjs oublier [service]  → retire la clé du coffre.
// Windows : Coffre de Windows (PasswordVault). Mac : trousseau (security).
import { run } from './lib.mjs';

const VAULT = "[void][Windows.Security.Credentials.PasswordVault,Windows.Security.Credentials,ContentType=WindowsRuntime]; $v=New-Object Windows.Security.Credentials.PasswordVault;";

const MOTIF = { elevenlabs: ['^sk_\\S{20,}$', 'sk_????????????????????*'], pexels: ['^[A-Za-z0-9]{40,64}$', '????????????????????????????????????????*'], pixabay: ['^[0-9]+-[0-9a-f]{20,}$', '[0-9]*-?????????????????????*'] };
export async function readKey(svc = 'elevenlabs') {
  if (process.platform === 'win32') {
    const r = await run('powershell', ['-NoProfile', '-Command', `${VAULT} try{$c=$v.Retrieve('NoahStudio','${svc}');$c.RetrievePassword();$c.Password}catch{}`]);
    return r.out.trim() || null;
  }
  const r = await run('security', ['find-generic-password', '-s', 'NoahStudio', '-a', svc, '-w']);
  return r.code === 0 ? r.out.trim() || null : null;
}

async function ranger(svc) {
  if (process.platform === 'win32') {
    const ps = `${VAULT} $k=Get-Clipboard -Raw; if(-not $k){'VIDE';exit}; $k=$k.Trim(); if($k -notmatch '${MOTIF[svc][0]}'){'PAS_UNE_CLE';exit}; try{$v.Remove($v.Retrieve('NoahStudio','${svc}'))}catch{}; $v.Add((New-Object Windows.Security.Credentials.PasswordCredential('NoahStudio','${svc}',$k))); Set-Clipboard -Value ' '; 'OK'`;
    return (await run('powershell', ['-NoProfile', '-Command', ps])).out.trim();
  }
  const sh = `k="$(pbpaste | tr -d '[:space:]')"; [ -z "$k" ] && { echo VIDE; exit; }; case "$k" in ${MOTIF[svc][1]}) ;; *) echo PAS_UNE_CLE; exit;; esac; security add-generic-password -U -s NoahStudio -a ${svc} -w "$k" && printf ' ' | pbcopy && echo OK`;
  return (await run('sh', ['-c', sh])).out.trim();
}

async function test(svc) {
  const key = await readKey(svc);
  if (!key) return 'ABSENTE';
  const r = svc === 'pexels'
    ? await fetch('https://api.pexels.com/v1/videos/search?query=city&per_page=1', { headers: { Authorization: key } })
    : svc === 'pixabay' ? await fetch(`https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=city&per_page=3`)
    : await fetch('https://api.elevenlabs.io/v1/models', { headers: { 'xi-api-key': key } });
  return r.status === 400 || r.status === 401 || r.status === 403 ? 'REFUSEE' : 'OK';
}

async function oublier(svc) {
  if (process.platform === 'win32') await run('powershell', ['-NoProfile', '-Command', `${VAULT} try{$v.Remove($v.Retrieve('NoahStudio','${svc}'))}catch{}`]);
  else await run('security', ['delete-generic-password', '-s', 'NoahStudio', '-a', svc]);
  return 'OK';
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const cmd = process.argv[2];
  const f = { ranger, test, oublier }[cmd];
  const svc = process.argv[3] || 'elevenlabs';
  if (!f || !MOTIF[svc]) { console.error('Usage : node cle.mjs ranger|test|oublier [elevenlabs|pixabay|pexels]'); process.exit(1); }
  console.log(await f(svc));
}
