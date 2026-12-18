# Haqqi Qrib — application

**🔗 Démo en ligne :** https://haqqi-qrib-app.web.app (déploiement Firebase Hosting)

| Écran | Aperçu |
|---|---|
| Page d’accueil (clair) | <img src="docs/demo/home.png" width="260"> |
| Page d’accueil (sombre) | <img src="docs/demo/home-dark.png" width="260"> |
| Assistant IA | <img src="docs/demo/assistant.png" width="260"> |
| Assistant — mode vocal | <img src="docs/demo/assistant-voice.png" width="260"> |

**Équipe :** Aya El Karnouni · Mohamed Amine Najja · Aymane Kourbisse (compte GitHub : `KOURBISSE01`) · Asmaa El Khadiri

**Onglet principal — Fhemni :** photo, scan ou PDF d’un courrier fictif → OCR (API vision ou Tesseract) → **quatre réponses** : ce que dit le courrier, ce qu’il faut faire (avec échéance et preuve), ce qui manque ou reste à confirmer, la prochaine étape. Champs extraits et correction repliés derrière « Voir les champs extraits », plan/brouillon/relais derrière « Préparer ma démarche ». `POST /fhemni/analyse` (multipart `file`), `GET /cases/{id}/reading`.

Les autres sections (Services, Quartier, Voix) sont des onglets. Exemples bilingues FR/AR.

**Page d’accueil (`/`) : l’application complète**, en français et en arabe, organisée en quatre sections accessibles depuis la barre de navigation :

1. **Services** — catalogue public de neuf démarches (RNP, RSU, AMO, aide sociale, permis de conduire, etc.) avec étapes, limites et sources officielles datées.
2. **Documents** — quatre PDF fictifs (texte ou scanné) : extraction de champs, provenance par page et extrait, correction attribuée, OCR local ou API vision, puis plan d’action, checklist et brouillon non transmis.
3. **Quartier** — propositions modérées avant publication, soutien unique, actions avec responsable, échéance, journal et justificatif fictif.
4. **Voix** — dictée darija (API STT ou navigateur), interprétation d’intentions, orientation vers une fiche et lecture à voix haute.

Le mode hors connexion (service worker, cache du catalogue et brouillon local) est actif sur le build de production.

**Démonstration autonome (`/mvp`) :** la lettre fictive d’éclairage public en trois étapes — Importer → Comprendre → Agir — reste accessible séparément, avec ses deux versions (nette / date floue) et F6 (`POST /mvp/analyze`).

## API MVP

| Route | Rôle |
|---|---|
| `GET /mvp/letters/clean` | Lettre nette, explications FR/AR, trois actions, délai lisible |
| `GET /mvp/letters/blurred` | Lettre à date floue, délai `unreadable`, aucune date |
| `POST /mvp/analyze` | F6 : `{text}` → explications citées + actions, ou 503/422/502 |

## Prototype étendu (API)

API FastAPI et interface React/TypeScript bilingue français/arabe. Le prototype étendu couvre le parcours central sur **données entièrement fictives** :

1. Catalogue public de neuf services avec sources officielles datées.
2. Dossiers privés éphémères : PDF fictifs à texte ou scannés, extraction de quatre champs, provenance par page et extrait, correction attribuée et suppression.
3. OCR local (Tesseract français/arabe) ou API vision pour les pages sans texte, avec provenance `ocr` et pages reconnues.
4. Explication sourcée, checklist et brouillon exportable marqué « NON TRANSMIS » ; reformulation optionnelle par une API OpenAI-compatible, avec validation et repli déterministe.
5. Partage révocable avec un relais humain fictif, limité aux champs cochés, avec remarques attribuées.
6. Participation de quartier : propositions modérées avant publication, soutien unique, retrait, actions avec responsable, échéance, journal et justificatif fictif.
7. Mode hors connexion : catalogue consulté mis en cache par service worker, fiche et plan restaurés, brouillon local éditable et synchronisation idempotente au retour du réseau.
8. Voix darija : dictée navigateur ou API STT, interprétation d’intentions darija/arabe/français par règles, orientation vers la fiche concernée et lecture à voix haute des fiches et explications.

Aucun compte réel, aucune donnée personnelle, aucun accès institutionnel, aucune décision d’éligibilité et aucun dépôt administratif.

Les informations sont des repères d’orientation, pas une garantie d’éligibilité ni une liste exhaustive des pièces. Sources vérifiées le 16 décembre 2026 : portail RNP, inscription AMO Tadamon et réclamation CNSS. Les extraits restent en français ; les traductions sont des reformulations du projet.

## Démarrer en local

Prérequis : Python 3.11+, uv, Node.js 20.19+ ou 22.12+, npm.

Terminal API :

```sh
cd backend
uv sync --locked
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal interface :

```sh
cd frontend
npm ci
npm run dev
```

Ouvrir http://127.0.0.1:5173. Documentation API : http://127.0.0.1:8000/docs.
Vite transmet les routes `/services`, `/cases`, `/mediators`, `/shares`, `/participants`, `/proposals`, `/actions`, `/voice`, `/models` et `/mvp` à l’API. La démonstration autonome est sur `/mvp`. Routes Fhemni : `/fhemni/analyse`, `/cases/{id}/reading`.

## Dossiers fictifs et confidentialité

- Quatre PDF fictifs fournis portent la mention « DOCUMENT FICTIF » : trois avec texte et un scanné (`scan.pdf`). Ils peuvent être importés depuis l’interface étendue.
- Chaque dossier reçoit un jeton aléatoire stocké sous forme de hash côté serveur ; les routes sans jeton valide répondent 404.
- Les valeurs ambiguës ou absentes ne sont pas devinées. Une correction conserve la valeur extraite, la page et l’extrait source.
- La suppression retire le dossier, ses champs et son brouillon de la base ; aucune copie du PDF n’est enregistrée.
- Le téléversement libre est désactivé par défaut (`HAQQI_TEAM_UPLOAD=1` requis pour la recette de l’équipe, fichiers synthétiques uniquement).
- Les PDF contenant du texte sont lus directement. Seules les pages sans texte passent par l’OCR (API vision si configurée, sinon Tesseract `fra+ara`, `pdftoppm`, 5 pages maximum). Les champs et pages reconnus par OCR portent la provenance `ocr`.
- L’explication est d’abord produite par des règles déterministes à partir des champs confirmés. Une valeur ambiguë n’est jamais utilisée comme confirmée.
- Une couche IA optionnelle (API OpenAI-compatible) reformule l’explication en français et en arabe. Sans configuration ou en cas d’erreur, le plan affiche `provider: deterministic` et un `fallback_reason` le cas échéant. Les sorties qui promettent un droit, un dépôt ou introduisent une référence ou une date absente des faits confirmés sont rejetées.
- Les relais humains, organisations, disponibilités et justificatifs d’action sont fictifs et étiquetés comme tels.
- La modération et la création d’actions utilisent `HAQQI_MODERATOR_TOKEN` (valeur de démonstration locale `demo-moderator`).

## Modèles par API (OCR vision, chat, voix)

Toute la couche modèles passe par **un client serveur unique compatible OpenAI** (`backend/app/model_api.py`). Aucune clé n’est exposée au navigateur. Copier `backend/.env.example` en `backend/.env` et renseigner les variables ; `GET /models/status` indique les capacités actives sans révéler les clés.

| Capacité | Variables | Repli si non configurée ou en échec |
|---|---|---|
| Reformulation de l’explication et F6 | `HAQQI_AI_MODEL` (+ clé et URL) | Plan déterministe / message « IA non configurée » |
| OCR des pages scannées | `HAQQI_VISION_MODEL` ou `HAQQI_AI_MODEL` | Tesseract local (`ocr_engine: local`) |
| Transcription vocale darija | `HAQQI_STT_MODEL` | Dictée navigateur (`SpeechRecognition`) |
| Synthèse vocale | `HAQQI_TTS_MODEL`, `HAQQI_TTS_VOICE` | Lecture navigateur (`speechSynthesis`) |

Variables communes : `HAQQI_AI_BASE_URL` et `HAQQI_AI_API_KEY`. Les alias `HAQQI_API_KEY`, `HAQQI_BASE_URL`, `HAQQI_CHAT_MODEL` sont aussi acceptés.

### Solution gratuite : profil Groq

Profil prêt à l’emploi : `backend/.env.free.example` (palier gratuit Groq, sans carte bancaire). Chat, OCR vision et transcription vocale passent par l’API ; la lecture vocale reste sur `speechSynthesis` du navigateur. Aucune clé n’est fournie dans le dépôt : créer la clé sur https://console.groq.com/keys, puis :

```sh
cd backend
cp .env.free.example .env
# renseigner HAQQI_AI_API_KEY dans .env
```

```sh
HAQQI_AI_BASE_URL=https://api.groq.com/openai/v1
HAQQI_AI_API_KEY=gsk_...
HAQQI_AI_MODEL=openai/gpt-oss-120b
HAQQI_VISION_MODEL=qwen/qwen3.8-27b
HAQQI_STT_MODEL=whisper-large-v3-turbo
```

| Capacité | Modèle gratuit | Endpoint | Repli si non configuré |
|---|---|---|---|
| Chat / F6 | `openai/gpt-oss-120b` | `/chat/completions` JSON mode | Réponses préparées / 503 |
| OCR vision | `qwen/qwen3.8-27b` | `/chat/completions` image base64 | Tesseract local |
| Transcription | `whisper-large-v3-turbo` | `/audio/transcriptions` | Dictée navigateur |
| Lecture vocale | `speechSynthesis` | navigateur | — |

Limites du palier gratuit (documentation Groq consultée le 16 décembre 2026) : environ 10 requêtes/minute, 100 requêtes/jour et 8 000 jetons/minute pour `openai/gpt-oss-120b` ; 10 requêtes/minute, 100 requêtes/jour et 8 000 jetons/minute pour `qwen/qwen3.8-27b` ; 100 requêtes/jour et 7 200 secondes audio/jour pour `whisper-large-v3-turbo`. Au-delà, l’API renvoie une erreur 429 : sans carte ni plan payant, aucune facturation automatique n’est déclenchée. Les limites exactes du compte sont visibles dans la console Groq. Les données transitent par un fournisseur externe (États-Unis, rétention jusqu’à 30 jours pour la fiabilité, désactivable) : n’envoyer que des documents fictifs.

### OCR par API vision

Les pages PDF sans texte sont rendues en PNG (200 dpi) puis envoyées au modèle vision via `/chat/completions` avec une image base64. Le modèle doit répondre en JSON `{"text": "..."}`. Le texte est ensuite passé dans la même extraction déterministe que l’OCR local. `ocr_engine` vaut `api` ou `local`.

Prérequis local : `pdftoppm` (poppler) et, pour le repli, `tesseract` avec les données `fra`, `ara`, `osd` dans `backend/app/data/tessdata`. Sans API ni Tesseract, un PDF scanné renvoie 503.

### Transcription et synthèse vocales par API

- `POST /voice/transcribe` (multipart `audio`) appelle `/audio/transcriptions`, puis passe la transcription dans l’interpréteur d’intentions existant.
- `POST /voice/speak` (`{"transcript": "..."}`) appelle `/audio/speech` et renvoie l’audio.
- Le navigateur utilise ces routes si `/models/status` indique `stt.configured` / `tts.configured` ; sinon il retombe sur `SpeechRecognition` et `speechSynthesis`.

### Garde-fous IA

Le prompt de reformulation contient uniquement les faits confirmés et les réserves, jamais le PDF brut. Pour F6 (`POST /mvp/analyze`), chaque explication doit citer une phrase exacte du texte fourni ; une citation absente renvoie 422. Le modèle ne décide d’aucun droit et ne déclenche aucune action.

## Mode hors connexion (PWA)

Le service worker n’est enregistré qu’en build de production. Pour le tester réellement :

```sh
cd frontend
npm run build
npm run preview
```

Ouvrir http://127.0.0.1:4173, attendre le premier chargement complet, puis couper le réseau.

Ce qui fonctionne hors connexion :

- l’application se recharge (shell précaché) ;
- la lettre MVP déjà chargée est restaurée depuis le stockage local (`haqqi.mvp.letter.*`) ;
- les fiches du catalogue déjà consultées et les réponses `/services` déjà chargées restent affichées ;
- le brouillon étendu est modifiable et synchronisé avec `PUT /cases/{id}/draft`.

Ce qui exige une connexion : import d’un nouveau document, OCR, IA, partage, participation, dictée et interprétation vocale.

## Voix darija

- Si `HAQQI_STT_MODEL` est configuré, le bouton « Parler en darija » enregistre le micro (`MediaRecorder`) et envoie l’audio à `/voice/transcribe`. Sinon, il utilise `SpeechRecognition` / `webkitSpeechRecognition` du navigateur.
- `POST /voice/interpret` reçoit la transcription, la normalise, détecte la langue, classe l’intention (`find_service`, `read_aloud`, `greeting`, `unknown`) et renvoie une réponse bilingue.
- Les intentions reconnues couvrent les neuf services du catalogue (RNP, RSU, AMO, aide sociale, permis de conduire, etc.). Une phrase hors périmètre renvoie `unknown`.
- La lecture à voix haute appelle `/voice/speak` si `HAQQI_TTS_MODEL` est configuré ; sinon elle utilise `speechSynthesis`.
- Limite assumée : la couverture darija reste limitée aux neuf services du catalogue ; un modèle vocal hors ligne dédié reste une extension.
- Option gratuite sans API : laisser `HAQQI_STT_MODEL` et `HAQQI_TTS_MODEL` vides et utiliser la dictée et la lecture du navigateur.

## Vérifier

```sh
cd backend
uv run pytest tests/test_mvp.py tests/test_voice.py tests/test_drafts.py tests/test_ai_ocr.py tests/test_cases.py tests/test_services.py tests/test_civic.py tests/test_model_api.py -q
cd ../frontend
npm run build
```

## Architecture et suite

Voir [ARCHITECTURE.md](ARCHITECTURE.md). Les extensions métier (AgriVision, FuiteWatch, BâtiSobre, AquaSolaire, CareLink) restent des domaines raccordables non implémentés dans ce prototype.

## Corrections apportées au mockup fourni

- La maquette HTML « Haqqi Qrib » et le DOCX ont servi de référence : cas éclairage public, trois étapes, deux versions de lettre, preuve surlignée, FR/AR, trois actions.
- Problèmes corrigés : le surlignage de preuve ne suivait pas le clic (le script ne relançait pas le rendu après `sel`), les actions étaient perdues entre étapes, le compteur ne se mettait pas à jour, la date floue restait partiellement lisible, le texte arabe utilisait un mélange de formulations, et le parcours n’était pas relié à une API.
- L’état coché est maintenant conservé dans `localStorage`, le délai flou est déclaré illisible, la lettre arabe est une traduction complète et le cas est servi par `GET /mvp/letters/*`.
- Le cahier des charges excluait médiation, votes, quartier, hors ligne, eau, énergie et santé : ces fonctions constituent l’application principale (`/`), la lettre récente restant sur `/mvp`.
- F6 (« lire un courrier avec une IA ») est implémenté comme extension API optionnelle, avec citation vérifiée.
