# Architecture — Haqqi Qrib

**Interface :** `/` sert l’application complète (services, documents, quartier, voix) ; `/mvp` conserve la démonstration de la lettre d’éclairage public. Le service worker n’est enregistré qu’en build de production.

## 1. Architecture réalisée

```mermaid
flowchart TD
    C[Citoyen sur téléphone ou ordinateur] --> UI[React et TypeScript bilingue — réalisé]
    UI --> API[FastAPI — réalisé]
    API --> CAT[Catalogue JSON versionné et sourcé — réalisé]
    CAT --> OFF[Liens officiels RNP et CNSS — réalisé]
    API --> DOS[Dossiers privés — réalisé]
    DOS --> DB[SQLite — dossiers, extractions, corrections — réalisé]
    DOS --> PDF[PDF fictifs à texte ou scannés — réalisé]
    PDF --> OCR[OCR : API vision si configurée, sinon Tesseract local — réalisé]
    DOS --> PLAN[Explication sourcée, checklist, brouillon — réalisé]
    PLAN -.-> IA[Reformulation IA via API contrôlée — réalisé]
    PLAN --> HUMAN[Revue humaine sur partage explicite et révocable — réalisé]
    HUMAN --> CONSENT[Consentement public distinct — réalisé]
    CONSENT --> MOD[Modération Sawt L’Hay — réalisé]
    MOD --> ACTION[Propositions et actions justifiées — réalisé]
    UI --> SW[Service worker et cache — réalisé]
    SW --> CACHE[Catalogue consulté et shell hors ligne — réalisé]
    DOS --> DRAFT[Brouillon local et file de synchronisation — réalisé]
    UI --> VOICE[Voix darija : micro navigateur ou API — réalisé]
    VOICE --> VAPI[POST /voice/transcribe, /voice/speak, /voice/interpret — réalisé]
    API --> MA[Client API modèles unique — réalisé]
    MA --> LLM[Chat, vision OCR, transcription, synthèse — réalisé]
    API --> MS[GET /models/status — réalisé]
```

## 2. Pipeline documentaire réalisé

```mermaid
flowchart TD
    A[Document fictif] --> B[Contrôler type réel, taille et nombre de pages]
    B --> C{Texte exploitable présent ?}
    C -->|Oui| D[Extraire le texte et les pages]
    C -->|Non| E[OCR : API vision, sinon Tesseract local]
    D --> F[Champs structurés et passages sources]
    E --> F
    F --> G[Correction et confirmation par l’usager]
    G --> H[Plan déterministe : explication, checklist, brouillon]
    H --> I{Modèle chat API configuré ?}
    I -->|Oui| J[Reformuler l’explication via API compatible OpenAI]
    I -->|Non| K[Conserver le plan déterministe]
    J --> L{Sortie valide ?}
    L -->|Oui| M[Plan reformulé, provenance llm]
    L -->|Non| K
    M --> N[Partage humain facultatif et révocable]
    K --> N
```

Le document reste une donnée non fiable : il ne donne jamais d’instruction au système. Le LLM ne publie rien, ne dépose aucune demande et ne décide d’aucun droit. Les garde-fous et les consentements sont des règles serveur.

## 3. Pipeline du catalogue public

```mermaid
sequenceDiagram
    participant U as Citoyen
    participant W as Interface React
    participant A as API FastAPI
    participant F as Catalogue JSON
    U->>W: Rechercher ou choisir une catégorie
    W->>A: GET /services?q=...&category=...
    A->>F: Lire le catalogue validé au démarrage
    A-->>W: Fiches publiques correspondantes
    U->>W: Ouvrir une fiche
    W->>A: GET /services/{id}
    A-->>W: Étapes, limites et références
    W-->>U: Afficher les informations et la date de vérification
    U->>W: Ouvrir la source officielle
    Note over U,F: Aucun compte ni document personnel ; appel IA absent du catalogue
```

## 4. Organisation réelle du projet

```text
haqqi-qrib-app/
├── ARCHITECTURE.md
├── README.md
├── backend/
│   ├── pyproject.toml
│   ├── app/
│   │   ├── main.py          # Application et routes publiques
│   │   ├── models.py        # Contrats du catalogue
│   │   ├── documents.py     # PDF, OCR local, extraction par règles
│   │   ├── case_models.py   # Contrats des dossiers
│   │   ├── case_store.py    # Persistance SQLite des dossiers
│   │   ├── case_routes.py   # Routes des dossiers privés
│   │   ├── plan.py          # Plan déterministe
│   │   ├── ai.py            # Reformulation IA optionnelle et contrôlée
│   │   ├── mediation_routes.py
│   │   ├── mediators.py     # Relais fictifs
│   │   ├── civic_models.py  # Contrats plan, partage, participation
│   │   ├── civic_store.py
│   │   ├── civic_routes.py
│   │   └── data/
│   │       ├── services.json
│   │       ├── samples/     # 3 PDF texte + 1 PDF scanné
│   │       └── tessdata/    # fra, ara, osd
│   └── tests/
│       ├── test_services.py
│       ├── test_cases.py
│       ├── test_civic.py
│       └── test_ai_ocr.py
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts       # Proxy /services, /cases, /mediators, /shares, /proposals, /actions
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── DocumentDemo.tsx
        ├── PlanAndShare.tsx
        ├── Community.tsx
        └── styles.css
```

## 5. Contrats du catalogue public

- `GET /services` : fiches publiques ; paramètres facultatifs `q` (120 caractères maximum) et `category` (`identite`, `sante`, `reclamation`). Recherche insensible à la casse et aux accents dans les textes français/arabe et mots-clés contrôlés. Les filtres se combinent par intersection.
- `GET /services/{id}` : fiche publique détaillée ; identifiant inconnu → HTTP 404.
- Erreur de paramètre → HTTP 422 ; résultat vide → HTTP 200 avec une liste vide.
- Version de fiche, dates de vérification et passages sources transmis par l’API.
- Interface française et arabe RTL ; les traductions sont des reformulations du projet, les extraits cités restent dans leur langue d’origine.
- Consultation seule : pas de compte, de téléversement, d’IA, de suivi individuel ni de dépôt administratif dans cette section.
- En développement, Vite sert la page et transmet les appels API à FastAPI. Aucune requête n’est envoyée aux sites officiels lors du simple affichage du catalogue.

## 6. Dossiers privés, OCR et extraction

- `POST /cases/samples` crée un dossier éphémère à partir d’un PDF fictif fourni (`complement`, `relance`, `ambigu`, `scan`) ; la réponse contient l’identifiant et le jeton d’accès.
- `GET /cases/{id}` renvoie les documents et les quatre champs extraits avec statut (`found`, `ambiguous`, `missing`, `corrected`), page, extrait, `source: text|ocr`. Les documents renvoient `extraction: text|ocr|mixed` et `ocr_pages`.
- `PATCH /cases/{id}/fields/{field_id}` enregistre une correction attribuée sans effacer la valeur extraite.
- `DELETE /cases/{id}` supprime le dossier et ses champs ; aucune copie du PDF n’est conservée.
- `POST /cases/{id}/documents` reste réservé à la recette de l’équipe (`HAQQI_TEAM_UPLOAD=1`), sur PDF fictifs à texte ou scannés uniquement.
- Les pages sans texte passent par l’OCR API vision si `HAQQI_VISION_MODEL` (ou `HAQQI_AI_MODEL`) et les identifiants sont configurés, sinon par Tesseract local (`tesseract -l fra+ara --psm 3`, `pdftoppm` 200 dpi), 5 pages maximum. Le document expose `ocr_engine: api|local`. En cas d’échec API, repli local explicite ; sans aucun moteur, 503.
- Sans jeton valide dans `X-Case-Token`, toute route privée répond 404.

## 7. Plan, médiation et participation

- `GET /cases/{id}/plan` produit une explication bilingue à partir des seuls champs confirmés, avec réserves sur les valeurs ambiguës, checklist et brouillon « NON TRANSMIS ». La réponse indique `provider: deterministic|llm`, `model` et `fallback_reason`.
- `GET /mediators` liste trois relais fictifs ; `POST /cases/{id}/shares` crée un partage limité à des champs choisis, avec jeton propre ; `DELETE /cases/{id}/shares/{share_id}` le révoque.
- `GET /shares/{share_id}` ne renvoie que les champs accordés ; `POST /shares/{share_id}/notes` ajoute une remarque attribuée au relais fictif.
- `POST /participants` crée une identité de démonstration ; `POST /proposals` soumet un texte à modération ; `GET /proposals` n’expose que les propositions publiées.
- `POST /proposals/{id}/review` (jeton de modération) publie ou refuse ; `PUT/DELETE /proposals/{id}/support` est idempotent ; `DELETE /proposals/{id}` retire la proposition pour son auteur.
- `POST /proposals/{id}/actions` et `POST /actions/{id}/events` documentent les actions avec responsable, échéance, statut et justificatif fictif obligatoire pour « réalisée » ou « contestée ».

## 8. IA et OCR réalisés

- Client unique `backend/app/model_api.py` compatible OpenAI : `chat_json` (`/chat/completions`), `vision_ocr` (`/chat/completions` avec image), `transcribe_audio` (`/audio/transcriptions`), `synthesize_speech` (`/audio/speech`). Configuration via `backend/.env` ou variables d’environnement ; `GET /models/status` expose les capacités sans clé.
- OCR : pages sans texte rendues en PNG puis envoyées au modèle vision ; réponse JSON `{"text": ...}`. Repli Tesseract local si l’API échoue. `ocr_engine` indique le moteur réellement utilisé.
- Extraction par règles déterministes à partir du texte natif ou OCR. Les champs OCR sont marqués `source: ocr` et restent corrigibles.
- Reformulation par API si `HAQQI_AI_MODEL` est défini. Le prompt contient les faits confirmés et les réserves, jamais le PDF brut.
- Sortie JSON contrôlée : longueur maximale, interdiction de promesse de droit, de diagnostic ou de dépôt, rejet des références ou dates absentes des faits confirmés. En cas d’échec ou de sortie rejetée, repli sur le plan déterministe avec `fallback_reason`.
- La checklist et le brouillon restent produits par les règles déterministes : le LLM ne modifie que le texte de l’explication.

## 9. Mode hors ligne et voix darija réalisés

- Service worker `frontend/public/sw.js` enregistré uniquement en production : précache du shell et des assets hachés, `NetworkFirst` pour `/services` et la navigation, `NetworkOnly` pour les routes privées et vocales. Les correspondances de cache utilisent `ignoreVary` pour que les assets servis avec `Vary: Origin` restent disponibles hors ligne.
- `GET/PUT /cases/{id}/draft` stocke un brouillon par dossier avec révision croissante. `PUT` exige `Idempotency-Key` : même clé et même contenu rejoués renvoient la même réponse ; révision périmée ou clé réutilisée avec un autre contenu renvoient 409 (`draft_conflict` ou `idempotency_conflict`).
- Hors connexion, le navigateur conserve le dossier ouvert (`haqqi.case.{id}`), le plan (`sessionStorage`), le brouillon local (`haqqi.draft.{id}`) et une file `haqqi.syncQueue` ; le bandeau permet de synchroniser au retour du réseau. L’import de nouveaux documents, l’OCR, l’IA, le partage, la participation et la voix restent indisponibles hors connexion.
- `POST /voice/interpret` reçoit une transcription (≤ 500 caractères), la normalise, détecte la langue (`ar`, `darija`, `fr`, `mixed`) et classe l’intention (`find_service`, `read_aloud`, `greeting`, `unknown`). La compréhension est déterministe et limitée aux neuf services du catalogue ; aucune décision n’est prise.
- `POST /voice/transcribe` (multipart audio) appelle l’API de transcription puis l’interpréteur. `POST /voice/speak` renvoie l’audio de synthèse.
- La dictée utilise l’API si `HAQQI_STT_MODEL` est configuré (enregistrement `MediaRecorder`), sinon `SpeechRecognition` du navigateur. La lecture utilise l’API si `HAQQI_TTS_MODEL` est configuré, sinon `speechSynthesis`. Un champ texte de secours reste disponible.

## 10. Extensions non implémentées

- Comptes réels, authentification forte et gestion multi-organisations.
- Reformulation de la checklist et du brouillon par LLM (volontairement laissée déterministe).
- Modèle vocal darija hors ligne dédié (Whisper local, Vosk) : la voix passe par l’API ou le navigateur. La couverture darija reste limitée aux neuf services du catalogue.
- Synchronisation hors ligne des soutiens, propositions et remarques de relais (seul le brouillon est mis en file).
- Domaines spécialisés AgriVision, FuiteWatch, BâtiSobre, AquaSolaire et CareLink : contrats de données décrits, moteurs absents.
- Déploiement public HTTPS et purge automatique planifiée ; seule la suppression manuelle existe.

## Module Fhemni

`backend/app/fhemni.py` construit quatre réponses déterministes (sens, actions + échéance + preuve, manques/incertitudes, prochaine étape) depuis les champs extraits ; `fhemni.py:enrich_reading` reformule résumé et prochaine étape par LLM, rejette toute date/référence absente des faits, repli `deterministic` avec `fallback_reason`. `POST /fhemni/analyse` accepte PDF, PNG, JPEG fictifs. Interface : `frontend/src/Fhemni.tsx` (onglet principal).
