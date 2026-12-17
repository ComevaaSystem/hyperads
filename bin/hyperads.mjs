#!/usr/bin/env node
/**
 * HyperAds en ligne de commande : les mêmes gestes que le connecteur, pour Claude Code,
 * Codex, Cursor, n8n ou un script. Un client léger, sans dépendance : il appelle l'API
 * d'HyperAds (hyperads.run/v1), avec une clé d'API (`HYPERADS_API_KEY`, créée dans
 * l'espace, rubrique Équipe) ou le jeton obtenu par `hyperads connexion`. La méthode reste
 * sur le serveur. Documentation : https://hyperads.run/developpeurs
 */

import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const BASE = (process.env.HYPERADS_URL ?? 'https://hyperads.run').replace(/\/+$/, '')
const DOSSIER = process.env.HYPERADS_DOSSIER ?? join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'hyperads')
const FICHIER = join(DOSSIER, 'connexion.json')
const VERSION = '0.2.0'
/** Une clé d'API de l'espace : sans navigateur, pour un serveur, n8n ou un script. Elle passe avant la connexion. */
const CLE = (process.env.HYPERADS_API_KEY ?? '').trim()
const PROTOCOLE = '2025-06-18'

class Erreur extends Error {}

const b64url = (buf) => buf.toString('base64url')

async function lireConnexion() {
  try {
    const c = JSON.parse(await readFile(FICHIER, 'utf8'))
    // Un jeton d'un autre serveur (essai contre production) ne s'envoie jamais.
    return c.base === BASE && typeof c.jeton === 'string' ? c : null
  } catch {
    return null
  }
}

async function garderConnexion(c) {
  await mkdir(DOSSIER, { recursive: true, mode: 0o700 })
  await writeFile(FICHIER, JSON.stringify(c, null, 2), { mode: 0o600 })
  await chmod(FICHIER, 0o600)
}

function ouvrirNavigateur(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
  } catch {
    // Sans navigateur (serveur, conteneur), l'adresse affichée suffit.
  }
}

async function json(url, init) {
  const r = await fetch(url, init)
  const texte = await r.text()
  let corps = null
  try {
    corps = texte ? JSON.parse(texte) : null
  } catch {
    corps = null
  }
  return { r, corps, texte }
}

/** Le flux OAuth du connecteur, avec une adresse de retour sur cette machine (127.0.0.1). */
async function connexion(sansNavigateur) {
  const { server, port, code } = await attendreRetour()
  const redirectUri = `http://127.0.0.1:${port}/retour`
  try {
    const inscrit = await json(`${BASE}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'HyperAds en ligne de commande', redirect_uris: [redirectUri] }),
    })
    if (!inscrit.r.ok || !inscrit.corps?.client_id) throw new Erreur(`Le serveur a refusé la connexion (${inscrit.r.status}).`)
    const clientId = inscrit.corps.client_id
    const verifier = b64url(randomBytes(32))
    const etat = b64url(randomBytes(16))
    const p = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code_challenge: b64url(createHash('sha256').update(verifier).digest()),
      code_challenge_method: 'S256',
      state: etat,
    })
    const adresse = `${BASE}/autoriser?${p}`
    process.stderr.write(`Ouvrez cette adresse pour autoriser HyperAds :\n${adresse}\n\nEn attente de votre accord…\n`)
    if (!sansNavigateur) ouvrirNavigateur(adresse)

    const retour = await code
    if (retour.get('state') !== etat) throw new Erreur('La réponse ne correspond pas à cette connexion. Relancez : hyperads connexion')
    if (retour.get('error')) throw new Erreur(retour.get('error') === 'access_denied' ? 'Connexion refusée.' : `Connexion impossible (${retour.get('error')}).`)

    const echange = await json(`${BASE}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: retour.get('code') ?? '', client_id: clientId, redirect_uri: redirectUri, code_verifier: verifier }),
    })
    if (!echange.r.ok || !echange.corps?.access_token) throw new Erreur('Le code a été refusé. Relancez : hyperads connexion')
    const expire = new Date(Date.now() + Number(echange.corps.expires_in ?? 0) * 1000).toISOString()
    await garderConnexion({ base: BASE, jeton: echange.corps.access_token, expire })
    process.stdout.write(`Connecté à HyperAds. Valable jusqu’au ${expire.slice(0, 10)}.\n`)
  } finally {
    server.close()
  }
}

/** Un petit serveur sur un port libre de 127.0.0.1, qui attend le retour de l'écran d'autorisation (10 minutes). */
function attendreRetour() {
  return new Promise((resolve, reject) => {
    let rendre
    let refuser
    const code = new Promise((ok, ko) => {
      rendre = ok
      refuser = ko
    })
    const minuterie = setTimeout(() => refuser(new Erreur('Délai dépassé (10 minutes). Relancez : hyperads connexion')), 10 * 60 * 1000)
    minuterie.unref()
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      if (url.pathname !== '/retour') {
        res.writeHead(404).end()
        return
      }
      const ok = !url.searchParams.get('error')
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(`<!doctype html><meta charset="utf-8"><title>HyperAds</title><body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem"><h1>${ok ? 'HyperAds est connecté' : 'Connexion refusée'}</h1><p>Vous pouvez fermer cet onglet et revenir à votre terminal.</p></body>`)
      clearTimeout(minuterie)
      rendre(url.searchParams)
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, code }))
  })
}

let suivant = 1

/** La clé d'API si elle est posée, sinon le jeton de `hyperads connexion`. */
async function jeton() {
  // Une clé ou un jeton ne part jamais en clair, sauf vers cette machine (essai local).
  const u = new URL(BASE)
  if (u.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && !u.hostname.endsWith('.localhost')) {
    throw new Erreur(`HYPERADS_URL doit commencer par https:// : ${BASE} ferait voyager votre clé en clair.`)
  }
  if (CLE) return CLE
  const c = await lireConnexion()
  if (!c) throw new Erreur('Pas encore connecté. Posez une clé (export HYPERADS_API_KEY=hyk_…, créée dans votre espace, rubrique Équipe) ou lancez : hyperads connexion')
  return c.jeton
}

const PERIMEE = () => (CLE ? 'Clé refusée : vérifiez HYPERADS_API_KEY, ou recréez-la dans votre espace, rubrique Équipe.' : 'Connexion expirée ou retirée. Lancez : hyperads connexion')

/** Un appel à l'API d'HyperAds : la liste des outils (GET), ou un outil (POST, ses arguments en corps JSON). */
async function api(chemin, corpsEnvoye) {
  const { r, corps, texte } = await json(`${BASE}${chemin}`, {
    method: corpsEnvoye === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${await jeton()}`, ...(corpsEnvoye === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: corpsEnvoye === undefined ? undefined : JSON.stringify(corpsEnvoye),
  })
  if (r.status === 401) throw new Erreur(PERIMEE())
  if (r.status === 429) throw new Erreur('Trop de requêtes. Réessayez dans une minute.')
  if (!corps) throw new Erreur(`Le serveur HyperAds a répondu ${r.status}.${texte ? ` ${texte.slice(0, 300)}` : ''}`)
  return corps
}

/** Un appel au serveur MCP d'HyperAds (sans état : chaque requête se suffit). Seules les consignes passent encore par là. */
async function rpc(methode, params) {
  const { r, corps, texte } = await json(`${BASE}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${await jeton()}`,
      'MCP-Protocol-Version': PROTOCOLE,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: suivant++, method: methode, params }),
  })
  if (r.status === 401) throw new Erreur(PERIMEE())
  if (r.status === 429) throw new Erreur('Trop de requêtes. Réessayez dans une minute.')
  if (!r.ok || !corps) throw new Erreur(`Le serveur HyperAds a répondu ${r.status}.${texte ? ` ${texte.slice(0, 300)}` : ''}`)
  if (corps.error) throw new Erreur(corps.error.message ?? 'Erreur du serveur HyperAds.')
  return corps.result
}

/** Tous les outils que cette clé ou cette connexion peut appeler, sous la forme du connecteur. */
async function outils() {
  const lu = await api('/v1/outils')
  if (!lu.ok) throw new Erreur(lu.erreur ?? 'La liste des outils est indisponible.')
  return lu.outils.map((o) => ({ name: o.nom, description: o.description, inputSchema: o.parametres }))
}

const premiereLigne = (t) => (t ?? '').split('\n')[0].trim()

/** Les arguments d'un outil : un objet JSON, `-` pour le lire sur l'entrée standard, ou des paires `--champ valeur`. */
async function argumentsDe(reste) {
  if (reste.length === 0) return {}
  if (reste[0] === '-') {
    let s = ''
    for await (const morceau of process.stdin) s += morceau
    return analyser(s)
  }
  if (reste[0].trim().startsWith('{')) return analyser(reste[0])
  const args = {}
  for (let i = 0; i < reste.length; i++) {
    const cle = reste[i]
    if (!cle.startsWith('--')) throw new Erreur(`Argument inattendu : ${cle}. Donnez un objet JSON, ou des paires --champ valeur.`)
    const valeur = reste[i + 1]
    if (valeur === undefined || valeur.startsWith('--')) {
      args[cle.slice(2)] = true
      continue
    }
    i++
    // « 12 », « true » ou « [..] » se lisent comme du JSON ; le reste reste du texte.
    try {
      args[cle.slice(2)] = JSON.parse(valeur)
    } catch {
      args[cle.slice(2)] = valeur
    }
  }
  return args
}

function analyser(s) {
  try {
    const v = JSON.parse(s)
    if (v && typeof v === 'object' && !Array.isArray(v)) return v
  } catch {
    // le message ci-dessous suffit
  }
  throw new Erreur('Les arguments doivent être un objet JSON, par exemple {"periode":"7j"}.')
}

/** La réponse d'un outil : le texte tel quel, un objet en JSON lisible ; un refus sur la sortie d'erreur. */
function afficherResultat(res) {
  if (!res.ok) throw new Erreur(res.erreur ?? 'L’outil a refusé.')
  const morceaux = Array.isArray(res.resultat) ? res.resultat : [res.resultat]
  for (const m of morceaux) {
    if (typeof m === 'string') process.stdout.write(`${m}\n`)
    else if (m && typeof m === 'object' && 'image' in m) process.stdout.write(`[image ${m.type ?? ''}]\n`)
    else process.stdout.write(`${JSON.stringify(m, null, 2)}\n`)
  }
}

const AIDE = `HyperAds ${VERSION} : vos campagnes Meta, Google, LinkedIn et TikTok depuis le terminal.

  hyperads connexion            Relier ce poste à votre espace HyperAds (ouvre le navigateur ;
                                --sans-navigateur pour seulement afficher l’adresse)
                                Sans navigateur (serveur, n8n, script) : export HYPERADS_API_KEY=hyk_…,
                                une clé créée dans votre espace, rubrique Équipe
  hyperads consignes            La méthode à suivre avant tout geste
  hyperads outils               La liste des gestes disponibles
  hyperads aide <outil>         Ce que fait un geste et ses arguments
  hyperads <outil> [arguments]  Faire un geste : '{"champ":"valeur"}', --champ valeur, ou - (entrée standard)
  hyperads deconnexion          Oublier le jeton de ce poste

Pas encore de compte ? https://hyperads.run · Documentation : https://hyperads.run/developpeurs`

async function principal(argv) {
  const [commande, ...reste] = argv
  switch (commande) {
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      process.stdout.write(`${AIDE}\n`)
      return
    case '--version':
    case '-v':
      process.stdout.write(`${VERSION}\n`)
      return
    case 'connexion':
    case 'login':
      return connexion(reste.includes('--sans-navigateur'))
    case 'deconnexion':
    case 'logout':
      await rm(FICHIER, { force: true })
      process.stdout.write('Jeton oublié sur ce poste. Pour le retirer partout, passez par votre espace HyperAds.\n')
      return
    case 'consignes': {
      const res = await rpc('initialize', { protocolVersion: PROTOCOLE, capabilities: {}, clientInfo: { name: 'hyperads-cli', version: VERSION } })
      process.stdout.write(`${res.instructions ?? ''}\n`)
      return
    }
    case 'outils':
    case 'tools': {
      const liste = await outils()
      if (reste.includes('--json')) {
        process.stdout.write(`${JSON.stringify(liste, null, 2)}\n`)
        return
      }
      for (const t of liste) process.stdout.write(`${t.name}  ${premiereLigne(t.description)}\n`)
      return
    }
    case 'aide': {
      const nom = reste[0]
      if (!nom) throw new Erreur('Quel outil ? Par exemple : hyperads aide lire_regie')
      const t = (await outils()).find((o) => o.name === nom)
      if (!t) throw new Erreur(`Outil inconnu : ${nom}. Voir : hyperads outils`)
      process.stdout.write(`${t.name}\n\n${t.description ?? ''}\n\nArguments :\n${JSON.stringify(t.inputSchema ?? {}, null, 2)}\n`)
      return
    }
    default: {
      const args = await argumentsDe(reste)
      // L'API refuse elle-même un nom inconnu (404) : plus besoin de relire la liste avant chaque geste.
      if (!/^[a-z][a-z0-9_]{1,63}$/.test(commande)) throw new Erreur(`Commande ou outil inconnu : ${commande}. Voir : hyperads outils`)
      afficherResultat(await api(`/v1/outils/${commande}`, args))
    }
  }
}

// `hyperads outils | head` ferme la sortie en route : ce n'est pas une erreur.
process.stdout.on('error', (e) => {
  if (e.code === 'EPIPE') process.exit(0)
  throw e
})

principal(process.argv.slice(2)).catch((e) => {
  process.stderr.write(`${e instanceof Erreur ? e.message : `Erreur inattendue : ${e?.message ?? e}`}\n`)
  process.exitCode = 1
})
