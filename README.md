<<<<<<< HEAD
# Yashinu Colab — Cloud Code Execution Platform

Plateforme de développement collaboratif permettant l'exécution de code **Python**, **Node.js** et **C** dans des conteneurs Docker isolés, avec authentification Google OAuth2 et historique d'exécution persistant.

---

## 🏗️ Architecture

```
Yashinu Colab/
├── Front/          # Angular 17 frontend
├── Back/           # Spring Boot 3 backend
└── infra/          # Infrastructure scripts (VM setup, Docker config)
```

---

## 🔒 Configuration des secrets (à faire avant de lancer le projet)

Les secrets ne sont **jamais** commitées. Deux fichiers de template sont fournis.

### 1. Frontend Angular

```bash
# Copier le template
cp Front/src/environments/environment.example.ts Front/src/environments/environment.ts
```

Puis éditer `Front/src/environments/environment.ts` :

```typescript
export const environment = {
  production: false,
  apiBaseUrl: 'http://<IP_DE_TA_VM>:8085',   // ou localhost:8085 en dev local
  googleClientId: 'VOTRE_GOOGLE_CLIENT_ID.apps.googleusercontent.com'
};
```

### 2. Backend Spring Boot

```bash
# Copier le template
cp Back/src/main/resources/application-local.example.yml \
   Back/src/main/resources/application-local.yml
```

Puis éditer `Back/src/main/resources/application-local.yml` :

```yaml
spring:
  datasource:
    url: jdbc:postgresql://YOUR_DB_HOST:5432/yashinucolab
    username: YOUR_DB_USERNAME
    password: YOUR_DB_PASSWORD

docker:
  host: tcp://YOUR_DOCKER_HOST:2375
  cert-path: /path/to/docker-certs

google:
  client-id: "VOTRE_GOOGLE_CLIENT_ID"
```

---

## 🚀 Démarrage

### Prérequis

- Java 17+
- Node.js 18+ / npm
- Angular CLI (`npm install -g @angular/cli`)
- PostgreSQL accessible (local ou VM)
- Docker daemon accessible (TCP)

### Backend

```bash
cd Back
./mvnw spring-boot:run
# ou avec IntelliJ : lancer CodePlatformApplication
```

### Frontend

```bash
cd Front
npm install
npm run start
# → http://localhost:4200
```

---

## 📦 Variables d'environnement — récapitulatif

| Fichier | Gitignorée | Ce qu'il contient |
|---|---|---|
| `Front/src/environments/environment.ts` | ✅ | Google Client ID, URL API backend |
| `Front/src/environments/environment.prod.ts` | ✅ | Idem (prod) |
| `Back/src/main/resources/application-local.yml` | ✅ | DB host/user/pass, Docker host, Google Client ID |
| `Front/src/environments/environment.example.ts` | ❌ (commitée) | Template vide à copier |
| `Back/src/main/resources/application-local.example.yml` | ❌ (commitée) | Template vide à copier |

---

## 🛡️ Sécurité

- Aucun secret (IP, mot de passe, Client ID) n'est commité dans ce dépôt.
- Les fichiers sensibles sont listés dans `.gitignore`.
- Les tokens JWT sont stockés en `localStorage` côté frontend.
- Les conteneurs Docker s'exécutent avec des limites mémoire/CPU/timeout.
=======
# Yashinu-Colab
>>>>>>> 8081d3afe98c37499dcca9c3727769f0550d2fcc
